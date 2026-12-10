import { describe, expect, it, vi } from "vitest";
import type { BlockCase } from "./block-case";

// As cookies.test.ts does: the module reads env for the Secure and __Host- attributes.
vi.mock("~/env.js", () => ({ env: { NODE_ENV: "test" } }));

const { decodeBlockCase, encodeBlockCase, identityUnchanged, mergeBlockCase } = await import("./block-case");

// The rules these cover are in ios-port/account-block/SPEC.md § The stored case, ported from
// iOS Managers/BlockCaseStore.swift.

describe("encode and decode", () => {
  it("round-trips a whole case", () => {
    const value: BlockCase = { caseId: "c1", userId: "u1", fullName: "Ada Lovelace", email: "ada@example.com" };
    expect(decodeBlockCase(encodeBlockCase(value))).toEqual(value);
  });

  it("survives the characters a cookie serialiser would mangle", () => {
    const value: BlockCase = { caseId: "c1", fullName: 'Ada "A" Lovelace, Jr;' };
    const raw = encodeBlockCase(value);
    expect(raw).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeBlockCase(raw)).toEqual(value);
  });

  it("reads nothing as no case", () => {
    expect(decodeBlockCase(undefined)).toBeNull();
    expect(decodeBlockCase("")).toBeNull();
  });

  it("reads a malformed cookie as no case rather than throwing", () => {
    expect(decodeBlockCase("not base64url !!")).toBeNull();
    expect(decodeBlockCase(Buffer.from("not json", "utf8").toString("base64url"))).toBeNull();
    expect(decodeBlockCase(Buffer.from('"a string"', "utf8").toString("base64url"))).toBeNull();
    expect(decodeBlockCase(Buffer.from("[1,2]", "utf8").toString("base64url"))).toBeNull();
  });

  it("refuses values outside their bounds, so nothing oversized reaches the backend", () => {
    expect(decodeBlockCase(encodeBlockCase({ caseId: "c".repeat(101) }))).toBeNull();
    expect(decodeBlockCase(encodeBlockCase({ fullName: "n".repeat(201) }))).toBeNull();
    expect(decodeBlockCase(encodeBlockCase({ email: `${"e".repeat(321)}` }))).toBeNull();
  });

  it("refuses a field of the wrong type", () => {
    const raw = Buffer.from(JSON.stringify({ caseId: 42 }), "utf8").toString("base64url");
    expect(decodeBlockCase(raw)).toBeNull();
  });

  it("reads an empty object as no case", () => {
    expect(decodeBlockCase(encodeBlockCase({}))).toBeNull();
  });
});

describe("mergeBlockCase (iOS BlockCaseStore.write: only non-empty values are written)", () => {
  it("adds the case without blanking the identity captured earlier", () => {
    const stored: BlockCase = { userId: "u1", fullName: "Ada Lovelace", email: "ada@example.com" };
    expect(mergeBlockCase(stored, { caseId: "c1" })).toEqual({
      caseId: "c1",
      userId: "u1",
      fullName: "Ada Lovelace",
      email: "ada@example.com",
    });
  });

  it("never lets a thinner refusal wipe a stored value", () => {
    const stored: BlockCase = { caseId: "c1", fullName: "Ada Lovelace" };
    expect(mergeBlockCase(stored, { caseId: "c1", fullName: "" })).toEqual(stored);
    expect(mergeBlockCase(stored, { caseId: "c1", fullName: "   " })).toEqual(stored);
    expect(mergeBlockCase(stored, { caseId: "c1", fullName: undefined })).toEqual(stored);
  });

  it("takes a newer value over a stored one", () => {
    expect(mergeBlockCase({ email: "old@example.com" }, { email: "new@example.com" })).toEqual({
      email: "new@example.com",
    });
  });

  it("works from nothing stored", () => {
    expect(mergeBlockCase(null, { caseId: "c1" })).toEqual({ caseId: "c1" });
  });
});

describe("identityUnchanged, so /api/users/me doesn't send a Set-Cookie on every page", () => {
  const stored: BlockCase = { userId: "u1", fullName: "Ada Lovelace", email: "ada@example.com" };

  it("is true when the identity is already stored", () => {
    expect(identityUnchanged(stored, { userId: "u1", fullName: "Ada Lovelace", email: "ada@example.com" })).toBe(true);
  });

  it("is true when the patch adds nothing", () => {
    expect(identityUnchanged(stored, {})).toBe(true);
    expect(identityUnchanged(stored, { fullName: "" })).toBe(true);
  });

  it("is false when anything differs or is new", () => {
    expect(identityUnchanged(stored, { email: "new@example.com" })).toBe(false);
    expect(identityUnchanged(null, { userId: "u1" })).toBe(false);
    expect(identityUnchanged({ userId: "u1" }, { userId: "u1", fullName: "Ada Lovelace" })).toBe(false);
  });

  it("does not count a stored case as a reason to rewrite", () => {
    expect(identityUnchanged({ ...stored, caseId: "c1" }, { userId: "u1", fullName: "Ada Lovelace", email: "ada@example.com" })).toBe(true);
  });
});

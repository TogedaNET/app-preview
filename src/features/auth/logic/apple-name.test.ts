import { describe, expect, it } from "vitest";
import {
  type AppleName,
  appleNameFor,
  NO_NAME_PREFILL,
  parseAppleName,
  serializeAppleName,
} from "./apple-name";

const name: AppleName = { userId: "u-1", firstName: "Anne", lastName: "Petrova" };

// The criteria are ticket 1.2's (§14 of its spec) plus onboarding's Rules 36-37.
describe("parseAppleName", () => {
  it("round-trips", () => {
    expect(parseAppleName(serializeAppleName(name))).toEqual(name);
  });

  it("reads nothing as null", () => {
    expect(parseAppleName(undefined)).toBe(null);
    expect(parseAppleName("")).toBe(null);
  });

  it("reads anything malformed as null", () => {
    expect(parseAppleName("not json")).toBe(null);
    expect(parseAppleName("null")).toBe(null);
    expect(parseAppleName('"Anne"')).toBe(null);
    expect(parseAppleName("[]")).toBe(null);
    expect(parseAppleName("{}")).toBe(null);
    expect(parseAppleName('{"firstName":"Anne","lastName":"Petrova"}')).toBe(null);
    expect(parseAppleName('{"userId":"","firstName":"Anne","lastName":"Petrova"}')).toBe(null);
    expect(parseAppleName('{"userId":"u-1","firstName":7,"lastName":null}')).toBe(null);
  });

  it("trims, and keeps one name when the other is missing", () => {
    expect(parseAppleName('{"userId":"u-1","firstName":"  Anne  ","lastName":""}')).toEqual({
      userId: "u-1",
      firstName: "Anne",
      lastName: "",
    });
  });

  it("drops a name over 100 characters", () => {
    const long = "a".repeat(101);
    expect(parseAppleName(`{"userId":"u-1","firstName":"${long}","lastName":"Petrova"}`)).toEqual({
      userId: "u-1",
      firstName: "",
      lastName: "Petrova",
    });
    expect(parseAppleName(`{"userId":"u-1","firstName":"${long}","lastName":"${long}"}`)).toBe(null);
  });
});

describe("appleNameFor", () => {
  it("pre-fills only the account the cookie names", () => {
    expect(appleNameFor(name, "u-1")).toEqual({ firstName: "Anne", lastName: "Petrova" });
    expect(appleNameFor(name, "u-2")).toBe(NO_NAME_PREFILL);
    expect(appleNameFor(name, null)).toBe(NO_NAME_PREFILL);
    expect(appleNameFor(name, undefined)).toBe(NO_NAME_PREFILL);
    expect(appleNameFor(null, "u-1")).toBe(NO_NAME_PREFILL);
  });

  it("collapses runs of whitespace", () => {
    expect(appleNameFor({ ...name, firstName: "Anne   Marie" }, "u-1").firstName).toBe("Anne Marie");
  });

  it("drops a name step 1 would reject, and keeps the other", () => {
    expect(appleNameFor({ ...name, firstName: "Al" }, "u-1")).toEqual({
      firstName: "",
      lastName: "Petrova",
    });
    expect(appleNameFor({ ...name, lastName: "Anne-Marie" }, "u-1")).toEqual({
      firstName: "Anne",
      lastName: "",
    });
    expect(appleNameFor({ ...name, lastName: "O'Brien" }, "u-1").lastName).toBe("");
  });

  it("keeps a name in any alphabet", () => {
    expect(appleNameFor({ userId: "u-1", firstName: "Мария", lastName: "José" }, "u-1")).toEqual({
      firstName: "Мария",
      lastName: "José",
    });
  });
});

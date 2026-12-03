import { describe, expect, it } from "vitest";
import { loginPath, safeReturnTo } from "./returnTo";

describe("safeReturnTo", () => {
  it("keeps a path on this site", () => {
    expect(safeReturnTo("/event?id=07ba42af")).toBe("/event?id=07ba42af");
    expect(safeReturnTo("/club/f933f666/tiers/1/subscribe")).toBe("/club/f933f666/tiers/1/subscribe");
    expect(safeReturnTo("/")).toBe("/");
    expect(safeReturnTo("/search?q=run%20club#top")).toBe("/search?q=run%20club#top");
  });

  it("falls back for anything that could leave the site", () => {
    for (const bad of [
      "//evil.com",
      "//evil.com/path",
      "/\\evil.com",
      "\\\\evil.com",
      "https://evil.com",
      "http:/evil.com",
      "javascript:alert(1)",
      "evil.com",
      "%2F%2Fevil.com",
      "/%2F%2Fevil.com",
      "/%5Cevil.com",
      "/\tevil",
      "/\nevil",
      "/%0d%0aSet-Cookie:x",
    ]) {
      expect(safeReturnTo(bad), bad).toBe("/");
    }
  });

  it("falls back for empty, broken or over-long values", () => {
    expect(safeReturnTo(null)).toBe("/");
    expect(safeReturnTo(undefined)).toBe("/");
    expect(safeReturnTo("")).toBe("/");
    expect(safeReturnTo("/%E0%A4%A")).toBe("/");
    expect(safeReturnTo(`/${"a".repeat(512)}`)).toBe("/");
  });

  it("uses the fallback given", () => {
    expect(safeReturnTo("//evil.com", "/settings")).toBe("/settings");
  });
});

describe("loginPath", () => {
  it("encodes a safe returnTo", () => {
    expect(loginPath("/event?id=1&tab=all")).toBe("/login?returnTo=%2Fevent%3Fid%3D1%26tab%3Dall");
  });

  it("never carries an unsafe one", () => {
    expect(loginPath("//evil.com")).toBe("/login?returnTo=%2F");
  });
});

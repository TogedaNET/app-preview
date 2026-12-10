// iOS has no unit test for these; the cases come from `Helpers/ExternalAppsDeepLinks.swift:104-185`
// (the web address each helper falls back to, and `linkedInURLToName`'s rules).
import { describe, expect, it } from "vitest";
import { instagramUrl, linkedinUrl, linkedinUrlToName, tiktokUrl, xUrl } from "./socials";

describe("handle URLs", () => {
  it("builds each platform's web address", () => {
    expect(instagramUrl("togeda")).toBe("https://www.instagram.com/togeda/");
    expect(tiktokUrl("togeda")).toBe("https://www.tiktok.com/@togeda");
    expect(xUrl("togeda")).toBe("https://x.com/togeda");
  });

  it("has no address for an empty or blank handle", () => {
    for (const build of [instagramUrl, tiktokUrl, xUrl]) {
      expect(build("")).toBeNull();
      expect(build("   ")).toBeNull();
    }
  });

  it("encodes a handle so it can't break out of the path", () => {
    expect(instagramUrl("a/../b")).toBe("https://www.instagram.com/a%2F..%2Fb/");
    expect(xUrl("a?b=c")).toBe("https://x.com/a%3Fb%3Dc");
  });
});

describe("linkedinUrl", () => {
  it("keeps an http(s) URL", () => {
    expect(linkedinUrl("https://www.linkedin.com/in/john-smith")).toBe("https://www.linkedin.com/in/john-smith");
    expect(linkedinUrl("  http://linkedin.com/in/jane  ")).toBe("http://linkedin.com/in/jane");
  });

  it("refuses anything that isn't http(s), so no script can run from an href", () => {
    expect(linkedinUrl("javascript:alert(1)")).toBeNull();
    expect(linkedinUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(linkedinUrl("linkedin.com/in/jane")).toBeNull();
    expect(linkedinUrl("")).toBeNull();
  });
});

describe("linkedinUrlToName (iOS linkedInURLToName)", () => {
  it("reads the first two parts after /in/, capitalised", () => {
    expect(linkedinUrlToName("https://www.linkedin.com/in/john-smith-123456")).toBe("John Smith");
    expect(linkedinUrlToName("https://www.linkedin.com/in/JOHN-SMITH")).toBe("John Smith");
    expect(linkedinUrlToName("https://www.linkedin.com/in/john-smith/")).toBe("John Smith");
  });

  it("has no name when there is only one part", () => {
    expect(linkedinUrlToName("https://www.linkedin.com/in/john")).toBeNull();
  });

  it("has no name without an /in/ segment", () => {
    expect(linkedinUrlToName("https://www.linkedin.com/company/togeda-app")).toBeNull();
    expect(linkedinUrlToName("https://www.linkedin.com/in/")).toBeNull();
  });

  it("has no name for something that isn't a URL", () => {
    expect(linkedinUrlToName("john-smith")).toBeNull();
  });
});

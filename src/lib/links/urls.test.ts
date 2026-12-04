import { describe, expect, it } from "vitest";
import { canonicalUrl, clubPath, eventPath, shareUrl, withoutParams } from "./urls";

describe("urls", () => {
  it("builds the share link iOS builds, with the id encoded", () => {
    expect(shareUrl("event", "07ba42af")).toBe("https://app.togeda.net/in-app/event?id=07ba42af");
    expect(shareUrl("club", "f933f666")).toBe("https://app.togeda.net/in-app/club?id=f933f666");
    expect(shareUrl("event", "e 1&x=2")).toBe("https://app.togeda.net/in-app/event?id=e%201%26x%3D2");
  });

  it("builds page paths with the id as one encoded segment", () => {
    expect(eventPath("07ba42af")).toBe("/event/07ba42af");
    expect(clubPath("f933f666")).toBe("/club/f933f666");
    expect(eventPath("a/b?c")).toBe("/event/a%2Fb%3Fc");
  });

  it("points the canonical at the path URL on app.togeda.net", () => {
    expect(canonicalUrl("event", "E")).toBe("https://app.togeda.net/event/E");
    expect(canonicalUrl("club", "C 1")).toBe("https://app.togeda.net/club/C%201");
  });

  it("drops only the named query values", () => {
    const keys = ["join", "redirect_status", "payment_intent"];
    expect(withoutParams("/event/E?join=return&redirect_status=succeeded&x=1", keys)).toBe("/event/E?x=1");
    expect(withoutParams("/event/E?join=return", keys)).toBe("/event/E");
    expect(withoutParams("/in-app/event?id=E&join=return", keys)).toBe("/in-app/event?id=E");
  });

  it("leaves an address with nothing to drop exactly as it was", () => {
    expect(withoutParams("/in-app/club/C/tiers/T/subscribe", ["tiers"])).toBe("/in-app/club/C/tiers/T/subscribe");
    expect(withoutParams("/event/E?q=a%20b", ["join"])).toBe("/event/E?q=a%20b");
  });
});

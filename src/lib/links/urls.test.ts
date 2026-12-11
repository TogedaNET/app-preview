import { describe, expect, it } from "vitest";
import { canonicalUrl, clubPath, eventPath, legacyRedirect, shareUrl, userPath, withoutParams } from "./urls";

describe("urls", () => {
  it("builds the share link iOS builds, with the id encoded", () => {
    expect(shareUrl("event", "07ba42af")).toBe("https://app.togeda.net/in-app/event?id=07ba42af");
    expect(shareUrl("club", "f933f666")).toBe("https://app.togeda.net/in-app/club?id=f933f666");
    expect(shareUrl("event", "e 1&x=2")).toBe("https://app.togeda.net/in-app/event?id=e%201%26x%3D2");
  });

  // Ticket 1.9 moved profiles onto this host. iOS shares them on api.togeda.net, which answers
  // with an install page rather than the profile; the app opens either host, because it matches on
  // the path after /in-app/ and claims both in its entitlements.
  it("shares a profile on the web's own host, like events and clubs", () => {
    expect(shareUrl("user", "6b5cfa11")).toBe("https://app.togeda.net/in-app/user?id=6b5cfa11");
    expect(shareUrl("user", "u 1&x=2")).toBe("https://app.togeda.net/in-app/user?id=u%201%26x%3D2");
  });

  it("builds page paths with the id as one encoded segment", () => {
    expect(eventPath("07ba42af")).toBe("/event/07ba42af");
    expect(clubPath("f933f666")).toBe("/club/f933f666");
    expect(userPath("6b5cfa11")).toBe("/user/6b5cfa11");
    expect(eventPath("a/b?c")).toBe("/event/a%2Fb%3Fc");
    expect(userPath("a/b?c")).toBe("/user/a%2Fb%3Fc");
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

  it("moves a legacy address to its path page without the old id", () => {
    expect(legacyRedirect("/event", "?id=07ba42af-7ab7")).toBe("/event/07ba42af-7ab7");
    expect(legacyRedirect("/club", "?id=f933f666")).toBe("/club/f933f666");
  });

  it("keeps the rest of a legacy address's query, so a payment still comes back", () => {
    expect(legacyRedirect("/event", "?id=E1&redirect_status=succeeded&payment_intent=pi_1")).toBe(
      "/event/E1?redirect_status=succeeded&payment_intent=pi_1",
    );
    expect(legacyRedirect("/club", "?tiers=1&id=C1")).toBe("/club/C1?tiers=1");
  });

  it("leaves every other address alone", () => {
    expect(legacyRedirect("/event", "")).toBeNull();
    expect(legacyRedirect("/event", "?id=")).toBeNull();
    expect(legacyRedirect("/event", "?id=a%2Fb")).toBeNull();
    expect(legacyRedirect("/event", `?id=${"a".repeat(101)}`)).toBeNull();
    expect(legacyRedirect("/events", "?id=E1")).toBeNull();
    expect(legacyRedirect("/event/E1", "?id=E1")).toBeNull();
    expect(legacyRedirect("/in-app/event", "?id=E1")).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { appLink, appTarget } from "./app-link";

describe("appTarget (the /in-app shapes iOS URLHandler handles)", () => {
  it("reads event and club share links", () => {
    expect(appTarget("/in-app/event", "?id=E")).toEqual({ kind: "event", id: "E" });
    expect(appTarget("/in-app/club", "?id=C&store=1")).toEqual({ kind: "club", id: "C" });
  });

  it("reads both tier links", () => {
    expect(appTarget("/in-app/club/C/tiers/T/subscribe", "")).toEqual({
      kind: "tier",
      clubId: "C",
      tierId: "T",
      action: "subscribe",
    });
    expect(appTarget("/in-app/club/C%201/tiers/T/accept-price-change", "")).toEqual({
      kind: "tier",
      clubId: "C 1",
      tierId: "T",
      action: "accept-price-change",
    });
  });

  it("opens nothing for any other address", () => {
    expect(appTarget("/event/E", "")).toBeNull();
    expect(appTarget("/in-app/event", "")).toBeNull();
    expect(appTarget("/in-app/event", `?id=${"x".repeat(101)}`)).toBeNull();
    expect(appTarget("/in-app/user", "?id=U")).toBeNull();
    expect(appTarget("/in-app/event", "?id=A&id=B")).toBeNull();
    expect(appTarget("/in-app/club/C/tiers/T/cancel", "")).toBeNull();
    expect(appTarget("/in-app/club/%E0%A4%A/tiers/T/subscribe", "")).toBeNull();
  });
});

describe("appLink", () => {
  it("is togedaapp://<path after /in-app/> on iOS (transformURL)", () => {
    expect(appLink({ kind: "event", id: "E" }, "ios")).toBe("togedaapp://event?id=E");
    expect(appLink({ kind: "club", id: "C" }, "ios")).toBe("togedaapp://club?id=C");
    expect(appLink({ kind: "tier", clubId: "C", tierId: "T", action: "accept-price-change" }, "ios")).toBe(
      "togedaapp://club/C/tiers/T/accept-price-change",
    );
  });

  it("is an intent for the same /in-app path on Android, with the page to come back to", () => {
    expect(appLink({ kind: "event", id: "E" }, "android")).toBe(
      "intent://api.togeda.net/in-app/event?id=E#Intent;scheme=https;package=net.togeda.app;end",
    );
    expect(
      appLink({ kind: "tier", clubId: "C", tierId: "T", action: "subscribe" }, "android", "https://app.togeda.net/in-app/club/C/tiers/T/subscribe?store=1"),
    ).toBe(
      "intent://api.togeda.net/in-app/club/C/tiers/T/subscribe#Intent;scheme=https;package=net.togeda.app;" +
        "S.browser_fallback_url=https%3A%2F%2Fapp.togeda.net%2Fin-app%2Fclub%2FC%2Ftiers%2FT%2Fsubscribe%3Fstore%3D1;end",
    );
  });

  it("encodes every id, so it can't add to the link", () => {
    expect(appLink({ kind: "event", id: "x;package=evil#Intent;end" }, "android")).toBe(
      "intent://api.togeda.net/in-app/event?id=x%3Bpackage%3Devil%23Intent%3Bend#Intent;scheme=https;package=net.togeda.app;end",
    );
    expect(appLink({ kind: "club", id: "a&b=c" }, "ios")).toBe("togedaapp://club?id=a%26b%3Dc");
  });
});

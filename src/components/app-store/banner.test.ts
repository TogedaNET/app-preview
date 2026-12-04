import { describe, expect, it } from "vitest";
import { APP_BANNER_COOKIE, appBannerCookie } from "./banner";
import { APP_STORE_URL, PLAY_STORE_URL, platformOf, storeUrlFor } from "./store-links";

describe("appBannerCookie", () => {
  it("hides the banner for 30 days on every path", () => {
    expect(appBannerCookie(false)).toBe(`${APP_BANNER_COOKIE}=1; Max-Age=2592000; Path=/; SameSite=Lax`);
  });

  it("is Secure on https", () => {
    expect(appBannerCookie(true)).toBe(`${APP_BANNER_COOKIE}=1; Max-Age=2592000; Path=/; SameSite=Lax; Secure`);
  });
});

describe("storeUrlFor", () => {
  const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1";
  const android = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36";
  const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0 Safari/537.36";

  it("sends an iPhone to the App Store", () => {
    expect(storeUrlFor(platformOf(iphone))).toBe(APP_STORE_URL);
  });

  it("sends Android to Google Play", () => {
    expect(storeUrlFor(platformOf(android))).toBe(PLAY_STORE_URL);
  });

  it("lets a desktop or unknown visitor pick", () => {
    expect(storeUrlFor(platformOf(mac))).toBeNull();
    expect(storeUrlFor("unknown")).toBeNull();
  });
});

// The app's store pages, and which one a phone gets. The user agent picks the link only, never a layout.

export const APP_STORE_URL = "https://apps.apple.com/bg/app/togeda-friends-activities/id6737203832";
export const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=net.togeda.app";

export type Platform = "ios" | "android" | "desktop" | "unknown";

/** The visitor's platform from the user agent, for picking a store or a deep link. */
export function platformOf(userAgent: string): Platform {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return "ios";
  if (/Android/i.test(userAgent)) return "android";
  return "desktop";
}

/** The store page for this platform; null when the visitor should pick (desktop, unknown). */
export function storeUrlFor(platform: Platform): string | null {
  if (platform === "ios") return APP_STORE_URL;
  if (platform === "android") return PLAY_STORE_URL;
  return null;
}

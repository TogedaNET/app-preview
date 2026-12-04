// The "Get the app" banner's memory: a cookie, so the server renders the right first paint (no
// flash, no layout shift), which localStorage can't give. Per device, nothing personal: it isn't
// cleared on sign-out.

export const APP_BANNER_COOKIE = "togeda_app_banner_hidden";

/** Closing the banner hides it for 30 days (ARCHITECTURE §1). */
export const APP_BANNER_HIDDEN_SECONDS = 30 * 24 * 60 * 60;

/** The `document.cookie` value that hides the banner; `Secure` on https. */
export function appBannerCookie(secure: boolean): string {
  return `${APP_BANNER_COOKIE}=1; Max-Age=${APP_BANNER_HIDDEN_SECONDS}; Path=/; SameSite=Lax${secure ? "; Secure" : ""}`;
}

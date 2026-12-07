import "server-only";
import { env } from "~/env.js";
import type { CookieWriter } from "~/lib/auth/cookies";
import {
  type EmailSubscriptionChoice,
  parseEmailSubscriptionChoice,
  serializeEmailSubscriptionChoice,
} from "../logic/email-subscription";

/**
 * The cookie that carries the Register page's email-updates choice from the code screen to
 * onboarding, where the profile is actually created (iOS keeps it in the keychain instead:
 * `RegistrationViewModel.swift:218-239`). ROADMAP § 1.1: a short-lived httpOnly cookie, never
 * localStorage.
 *
 * The choice is the browser's to make, but it must not be the browser's to *claim*: a consent record
 * the client could set in a request body is worthless. So the server writes it here once the sign-in
 * succeeds, and reads it back only for the account it names (`emailSubscriptionFor`, tested against
 * iOS's four cases in `logic/email-subscription.test.ts`).
 *
 * It lives in the slice's `server/` folder, not in `lib/`, because `lib/` may not import `features/`
 * (ARCHITECTURE §3) and the rule it encodes is this feature's.
 */

/**
 * 24 hours (decided 2026-12-07). iOS keeps the choice until onboarding clears it, so someone who
 * abandons onboarding and comes back days later is still subscribed there and is not here.
 * Forgetting consent is the safe direction. Ticket 1.5 owns the onboarding end of this.
 */
const MAX_AGE_SECONDS = 60 * 60 * 24;

const production = env.NODE_ENV === "production";

/** `__Host-` in production, like the session cookies; a plain name in dev, where Safari drops Secure. */
export const EMAIL_CHOICE_COOKIE = `${production ? "__Host-" : ""}togeda_sub`;

const attributes = (maxAge: number) =>
  ({ httpOnly: true, secure: production, sameSite: "lax", path: "/", maxAge }) as const;

export function setEmailChoiceCookie(jar: CookieWriter, choice: EmailSubscriptionChoice): void {
  jar.set(EMAIL_CHOICE_COOKIE, serializeEmailSubscriptionChoice(choice), attributes(MAX_AGE_SECONDS));
}

/** Deleted with the attributes it was set with, as the session cookies are. */
export function clearEmailChoiceCookie(jar: CookieWriter): void {
  jar.set(EMAIL_CHOICE_COOKIE, "", attributes(0));
}

/** What the cookie holds, or null when there is none and when it cannot be read. */
export function readEmailChoiceCookie(raw: string | undefined): EmailSubscriptionChoice | null {
  return parseEmailSubscriptionChoice(raw);
}

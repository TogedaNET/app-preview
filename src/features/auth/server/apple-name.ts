import "server-only";
import { env } from "~/env.js";
import type { CookieWriter } from "~/lib/auth/cookies";
import { type AppleName, parseAppleName, serializeAppleName } from "../logic/apple-name";

/**
 * The cookie that carries the name Apple returns on a first sign-in to onboarding's step 1, which
 * is the only place it can still be used (`../logic/apple-name.ts` says why it has to travel at
 * all).
 *
 * Shared by two tickets: 1.2 writes it with `setAppleNameCookie` in `/api/auth/apple`; 1.5 reads it
 * in `/onboarding/page.tsx` and clears it in `POST /api/users/me/profile`. The contract is pinned in
 * `ios-port/onboarding/SPEC.md` § "Apple's name"; this file is the only copy of it.
 *
 * It lives in the slice's `server/` folder, not in `lib/`, because `lib/` may not import `features/`
 * (ARCHITECTURE §3) and the rule it encodes is this feature's.
 */

/** 24 hours, as the email-updates choice gets (ticket 1.2 Rule 7). Long enough to finish onboarding. */
const MAX_AGE_SECONDS = 60 * 60 * 24;

const production = env.NODE_ENV === "production";

/** `__Host-` in production, like the session cookies; a plain name in dev, where Safari drops Secure. */
export const APPLE_NAME_COOKIE = `${production ? "__Host-" : ""}togeda_apple_name`;

const attributes = (maxAge: number) =>
  ({ httpOnly: true, secure: production, sameSite: "lax", path: "/", maxAge }) as const;

/** Written only when Apple actually sent a name, which is only ever on the first sign-in. */
export function setAppleNameCookie(jar: CookieWriter, name: AppleName): void {
  jar.set(APPLE_NAME_COOKIE, serializeAppleName(name), attributes(MAX_AGE_SECONDS));
}

/** Deleted with the attributes it was set with, as the session cookies are. */
export function clearAppleNameCookie(jar: CookieWriter): void {
  jar.set(APPLE_NAME_COOKIE, "", attributes(0));
}

/** What the cookie holds, or null when there is none and when it cannot be read. */
export function readAppleNameCookie(raw: string | undefined): AppleName | null {
  return parseAppleName(raw);
}

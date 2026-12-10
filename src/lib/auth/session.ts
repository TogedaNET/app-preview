import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { SessionUser } from "~/lib/app-api/types/auth";
import { loginPath } from "~/lib/links/returnTo";
import type { CognitoTokens } from "./cognito";
import { type CookieWriter, sessionCookies } from "./cookies";
import { refusedTokenClaims, type VerifiedUser, verifyAccessToken } from "./verify-jwt";

/** The signed-in person on the server. The access token goes only to the backend. */
export type Session = { user: VerifiedUser; accessToken: string };

/** The session in an access-token cookie value, or null when it is missing or doesn't verify. */
export async function readSession(accessToken: string | undefined): Promise<Session | null> {
  if (!accessToken) return null;
  const verified = await verifyAccessToken(accessToken);
  return verified ? { user: verified.user, accessToken } : null;
}

/**
 * Who is signed in for this request, from the cookies (server components, layouts, route handlers).
 * The middleware has already refreshed an expiring token earlier in the same request.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  const store = await cookies();
  return readSession(store.get(sessionCookies.names.access)?.value);
});

/**
 * A page that needs an account: a signed-out visitor is sent to sign in and brought back to `path`.
 *
 * The `(main)` layout only swaps the navigation for a slim bar, so the group itself turns nobody
 * away — every page in it that shows a person their own data has to say so itself (CLAUDE.md
 * § URLs: signed-out visitors get the event and club pages and the welcome page, nothing else).
 * Ticket 1.10 found this the hard way on `/settings`.
 */
export async function requireSession(path: string): Promise<void> {
  if (!(await getSession())) redirect(loginPath(path));
}

/** What the browser is told about the session: who, never the token. */
export const toSessionUser = (user: VerifiedUser): SessionUser => ({ id: user.username });

/**
 * A session from tokens Cognito (or the backend's googleSignIn) just issued: the access token is
 * verified, then `setCookies` puts the session cookies on the response and deletes the pre-0.2
 * cookie. Null when the token doesn't verify; its issuer, client and use are logged, never the token.
 */
export async function openSession(
  tokens: CognitoTokens,
): Promise<{ user: SessionUser; setCookies: (jar: CookieWriter) => void } | null> {
  const verified = await verifyAccessToken(tokens.accessToken);
  if (!verified) {
    console.warn("[session] sign-in token refused", refusedTokenClaims(tokens.accessToken));
    return null;
  }
  return {
    user: toSessionUser(verified.user),
    setCookies(jar) {
      sessionCookies.set(jar, {
        accessToken: tokens.accessToken,
        accessExpiresAt: verified.expiresAt,
        refreshToken: tokens.refreshToken,
        username: verified.user.username,
      });
      sessionCookies.clearLegacy(jar);
    },
  };
}

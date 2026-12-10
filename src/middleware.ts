// Runs before every page and /api request (see `config.matcher`): the legacy redirects, the CSRF
// check on /api writes, the blocked-account bounce, the session refresh, the signed-in-only paths and the nonce CSP. The fixed security headers are
// in next.config.js, so they reach the files this matcher skips too. On Node, not the edge: the
// refresh needs node:crypto (SECRET_HASH) and the in-memory rate limiter.
import { type NextRequest, NextResponse } from "next/server";
import { env } from "~/env.js";
import type { ErrorResponse } from "~/lib/app-api/types/common";
import { readBlockCase } from "~/lib/auth/block-case";
import { sessionCookies } from "~/lib/auth/cookies";
import { looksLikeSession, needsRefresh, type RefreshOutcome, refreshSession } from "~/lib/auth/refresh";
import { verifyAccessToken } from "~/lib/auth/verify-jwt";
import { contentSecurityPolicy, newNonce } from "~/lib/http/csp";
import { isAllowedApiRequest } from "~/lib/http/csrf";
import { clientIp, hit } from "~/lib/http/rate-limit";
import { loginPath } from "~/lib/links/returnTo";
import { legacyRedirect } from "~/lib/links/urls";

/** Pages that need a signed-in person; a signed-out visit goes to /login and comes back. */
const SIGNED_IN_PATHS: readonly string[] = ["/onboarding"];

/**
 * The sign-in pages, which a blocked person is sent away from (ticket 1.6). Signing in would
 * succeed — the web signs in at Cognito, which knows nothing of Togeda bans — and the first backend
 * call would eject them again, so without this they can loop through sign-in and ejection without
 * ever being told why.
 *
 * Public event and club pages stay reachable (the owner's decision, 2026-12-08): the web's block is
 * on the account, not the device, so walling off the whole browser would keep a second person on a
 * shared computer out of pages any stranger can see, and a private window undoes it anyway.
 */
const BLOCKED_AWAY_FROM: readonly string[] = ["/login", "/register", "/verify", "/forgot-password"];

const REFRESH_WINDOW_SECONDS = env.SESSION_REFRESH_WINDOW_SECONDS ?? 120;
/** Refresh attempts per IP per minute (the budget the old /api/auth/refresh route had). */
const REFRESHES_PER_MINUTE = 10;

const isSignedInPath = (pathname: string) =>
  SIGNED_IN_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const csp = contentSecurityPolicy(newNonce(), { dev: env.NODE_ENV === "development" });

  // Legacy addresses move for good. Here, not in next.config.js redirects(), which would carry the
  // old `?id=` along. Next needs an absolute Location and makes a same-origin one relative itself,
  // so the server's bind address in req.nextUrl never reaches the browser.
  const legacy = legacyRedirect(pathname, search);
  if (legacy) return withCsp(NextResponse.redirect(new URL(legacy, req.nextUrl), 308), csp);

  if (pathname.startsWith("/api/") && !isAllowedApiRequest(req.method, req.headers)) {
    return withCsp(NextResponse.json<ErrorResponse>({ error: "Forbidden" }, { status: 403 }), csp);
  }

  // A blocked person has nothing to gain from the sign-in pages (ticket 1.6). Absolute Location for
  // the same reason as the legacy redirect above.
  if (BLOCKED_AWAY_FROM.includes(pathname) && readBlockCase(req.cookies)?.caseId) {
    return withCsp(NextResponse.redirect(new URL("/blocked", req.nextUrl), 307), csp);
  }

  const names = sessionCookies.names;
  const accessToken = req.cookies.get(names.access)?.value;
  const refreshToken = req.cookies.get(names.refresh)?.value;
  const username = req.cookies.get(names.user)?.value;
  const access = accessToken ? await verifyAccessToken(accessToken) : null;

  // The /api/auth routes set and clear the session themselves.
  let outcome: RefreshOutcome | null = null;
  if (
    !pathname.startsWith("/api/auth/") &&
    refreshToken &&
    username &&
    needsRefresh(access, Date.now() / 1000, REFRESH_WINDOW_SECONDS)
  ) {
    if (!looksLikeSession(refreshToken, username)) outcome = { kind: "refused" };
    else if (await hit(`session:refresh:${clientIp(req)}`, REFRESHES_PER_MINUTE)) {
      outcome = await refreshSession(refreshToken, username);
    }
    // Over the limit: Cognito isn't asked; the request goes on with what it has.
  }

  // The rest of this request (page or route) sees the session as it now is.
  if (outcome?.kind === "refreshed") req.cookies.set(names.access, outcome.accessToken);
  if (outcome?.kind === "refused") {
    req.cookies.delete(names.access);
    req.cookies.delete(names.refresh);
    req.cookies.delete(names.user);
  }
  const signedIn = outcome?.kind === "refreshed" || (outcome?.kind !== "refused" && access !== null);

  if (!signedIn && isSignedInPath(pathname)) {
    // Absolute for the same reason as the legacy redirect above: a relative Location throws.
    return withCsp(NextResponse.redirect(new URL(loginPath(pathname + search), req.nextUrl), 307), csp);
  }

  // Next.js takes the nonce from the request's CSP and puts it on every script it renders.
  const headers = new Headers(req.headers); // with the cookie changes above
  headers.set("content-security-policy", csp);
  // A layout is not given the path it is rendering, and the onboarding gate in `(main)/layout.tsx`
  // needs it to say where to come back to (ticket 1.5).
  headers.set("x-pathname", pathname + search);
  const res = withCsp(NextResponse.next({ request: { headers } }), csp);
  if (outcome?.kind === "refreshed") {
    sessionCookies.set(res.cookies, {
      accessToken: outcome.accessToken,
      accessExpiresAt: outcome.accessExpiresAt,
      refreshToken: outcome.refreshToken,
      username: outcome.username,
    });
  }
  if (outcome?.kind === "refused") sessionCookies.clear(res.cookies);
  return res;
}

function withCsp(res: NextResponse, csp: string): NextResponse {
  res.headers.set("Content-Security-Policy", csp);
  return res;
}

export const config = {
  runtime: "nodejs",
  // Everything except build assets, images and /.well-known (the apple-app-site-association rewrite).
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico|\\.well-known/|.*\\.(?:png|jpe?g|gif|svg|webp|ico)$).*)"],
};

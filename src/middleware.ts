// Runs before every page and /api request (see `config.matcher`): the CSRF check on /api writes,
// the session refresh, and the signed-in-only paths. On Node, not the edge: the refresh needs
// node:crypto (SECRET_HASH) and the in-memory rate limiter.
import { type NextRequest, NextResponse } from "next/server";
import { env } from "~/env.js";
import type { ErrorResponse } from "~/lib/app-api/types/common";
import { sessionCookies } from "~/lib/auth/cookies";
import { looksLikeSession, needsRefresh, type RefreshOutcome, refreshSession } from "~/lib/auth/refresh";
import { verifyAccessToken } from "~/lib/auth/verify-jwt";
import { isAllowedApiRequest } from "~/lib/http/csrf";
import { clientIp, hit } from "~/lib/http/rate-limit";
import { loginPath } from "~/lib/links/returnTo";

/** Pages that need a signed-in person; a signed-out visit goes to /login and comes back. None yet. */
const SIGNED_IN_PATHS: readonly string[] = [];

const REFRESH_WINDOW_SECONDS = env.SESSION_REFRESH_WINDOW_SECONDS ?? 120;
/** Refresh attempts per IP per minute (the budget the old /api/auth/refresh route had). */
const REFRESHES_PER_MINUTE = 10;

const isSignedInPath = (pathname: string) =>
  SIGNED_IN_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  if (pathname.startsWith("/api/") && !isAllowedApiRequest(req.method, req.headers)) {
    return NextResponse.json<ErrorResponse>({ error: "Forbidden" }, { status: 403 });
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
    // A relative Location: behind the proxy, req.nextUrl carries the server's bind address.
    return new NextResponse(null, { status: 307, headers: { Location: loginPath(pathname + search) } });
  }

  if (outcome?.kind === "refreshed") {
    const res = NextResponse.next({ request: req });
    sessionCookies.set(res.cookies, {
      accessToken: outcome.accessToken,
      accessExpiresAt: outcome.accessExpiresAt,
      refreshToken: outcome.refreshToken,
      username: outcome.username,
    });
    return res;
  }
  if (outcome?.kind === "refused") {
    const res = NextResponse.next({ request: req });
    sessionCookies.clear(res.cookies);
    return res;
  }
  return NextResponse.next();
}

export const config = {
  runtime: "nodejs",
  // Everything except build assets, images and /.well-known (the apple-app-site-association rewrite).
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico|\\.well-known/|.*\\.(?:png|jpe?g|gif|svg|webp|ico)$).*)"],
};

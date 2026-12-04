import "server-only";
import { createHash } from "node:crypto";
import { CognitoError, type CognitoTokens, cognitoRefreshAuth } from "./cognito";
import { type VerifiedAccessToken, verifyAccessToken } from "./verify-jwt";

/** How the middleware leaves the session after a refresh attempt. */
export type RefreshOutcome =
  /** New access token (and a new refresh token only when Cognito rotated it). */
  | { kind: "refreshed"; accessToken: string; accessExpiresAt: number; refreshToken?: string; username: string }
  /** The refresh token is dead or doesn't belong to this user: clear the session. */
  | { kind: "refused" }
  /** Couldn't ask (network, throttling, 5xx): keep the cookies, try again on a later request. */
  | { kind: "failed" };

/** Refresh when the access token is missing or invalid, or expires within `windowSeconds`. */
export function needsRefresh(access: VerifiedAccessToken | null, nowSeconds: number, windowSeconds: number): boolean {
  return !access || access.expiresAt - nowSeconds <= windowSeconds;
}

/**
 * Cheap checks before Cognito is asked, so a junk cookie costs no call against the pool's quota
 * (which iOS shares). Cognito refresh tokens are long base64url strings with dots; usernames
 * have no whitespace and at most 128 characters.
 */
export function looksLikeSession(refreshToken: string, username: string): boolean {
  return /^[A-Za-z0-9_.-]{20,4096}$/.test(refreshToken) && /^\S{1,128}$/u.test(username);
}

/** Concurrent requests with the same refresh token share one Cognito call for this long. */
const SHARE_MS = 10_000;

export function createRefresher(deps: {
  refresh: (refreshToken: string, username: string) => Promise<CognitoTokens>;
  verify: (accessToken: string) => Promise<VerifiedAccessToken | null>;
  /** Whether a failure means the refresh token itself was refused, and a code for the log. */
  describe: (err: unknown) => { refused: boolean; code: string };
  now?: () => number;
}) {
  const now = deps.now ?? Date.now;
  const shared = new Map<string, { startedAt: number; outcome: Promise<RefreshOutcome> }>();

  async function run(refreshToken: string, username: string): Promise<RefreshOutcome> {
    try {
      const tokens = await deps.refresh(refreshToken, username);
      const verified = await deps.verify(tokens.accessToken);
      // The new token must be this cookie's user, or the cookies were mixed.
      if (verified?.user.username !== username) {
        console.warn("[session] refreshed token refused");
        return { kind: "refused" };
      }
      return {
        kind: "refreshed",
        accessToken: tokens.accessToken,
        accessExpiresAt: verified.expiresAt,
        refreshToken: tokens.refreshToken,
        username,
      };
    } catch (err) {
      const { refused, code } = deps.describe(err);
      console.warn(`[session] refresh ${refused ? "refused" : "failed"}: ${code}`);
      return refused ? { kind: "refused" } : { kind: "failed" };
    }
  }

  return function refreshSession(refreshToken: string, username: string): Promise<RefreshOutcome> {
    const t = now();
    for (const [key, entry] of shared) if (t - entry.startedAt >= SHARE_MS) shared.delete(key);
    const key = createHash("sha256").update(`${username}\n${refreshToken}`).digest("base64url");
    const existing = shared.get(key);
    if (existing) return existing.outcome;
    const outcome = run(refreshToken, username);
    shared.set(key, { startedAt: t, outcome });
    return outcome;
  };
}

/** NotAuthorized: the refresh token is expired, revoked or not this user's. UserNotFound: the account is gone. */
const REFUSED = new Set(["NotAuthorizedException", "UserNotFoundException"]);

export const refreshSession = createRefresher({
  refresh: cognitoRefreshAuth,
  verify: verifyAccessToken,
  describe: (err) =>
    err instanceof CognitoError
      ? { refused: REFUSED.has(err.code), code: err.code }
      : { refused: false, code: err instanceof Error ? err.name : "unknown" },
});

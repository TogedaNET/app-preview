import "server-only";
import { env } from "~/env.js";

/** 400 days, the cap browsers put on a cookie's lifetime. Cognito decides when the refresh token really ends. */
export const REFRESH_COOKIE_MAX_AGE = 60 * 60 * 24 * 400;

/** The pre-0.2 refresh cookie, set with this path only. */
const LEGACY_REFRESH = { name: "togeda_refresh", path: "/api/auth" } as const;

type CookieAttributes = {
  httpOnly: true;
  secure: boolean;
  sameSite: "lax";
  path: string;
  maxAge: number;
};

/** The part of NextResponse.cookies the session needs. */
export interface CookieWriter {
  set(name: string, value: string, attributes: CookieAttributes): unknown;
}

export type SessionTokens = {
  accessToken: string;
  /** The access token's `exp`, in seconds. */
  accessExpiresAt: number;
  /** Set at sign-in. A refresh sends one only when Cognito returned a new one. */
  refreshToken?: string;
  /** The Cognito username, needed for SECRET_HASH when refreshing. */
  username: string;
};

/**
 * The session cookies: httpOnly, SameSite=Lax, Path=/. In production also Secure, with the
 * __Host- prefix (no Domain, so no subdomain can set or read them). Dev uses plain names because
 * Safari drops Secure cookies on http://localhost.
 */
export function createSessionCookies(production: boolean) {
  const prefix = production ? "__Host-" : "";
  const names = {
    access: `${prefix}togeda_at`,
    refresh: `${prefix}togeda_rt`,
    user: `${prefix}togeda_uid`,
  } as const;
  const attributes = (maxAge: number, path = "/"): CookieAttributes => ({
    httpOnly: true,
    secure: production,
    sameSite: "lax",
    path,
    maxAge,
  });

  return {
    names,

    set(jar: CookieWriter, tokens: SessionTokens, nowMs = Date.now()) {
      // The browser drops the access cookie when the token expires; the middleware then refreshes.
      const accessMaxAge = Math.max(0, Math.floor(tokens.accessExpiresAt - nowMs / 1000));
      jar.set(names.access, tokens.accessToken, attributes(accessMaxAge));
      if (tokens.refreshToken) {
        jar.set(names.refresh, tokens.refreshToken, attributes(REFRESH_COOKIE_MAX_AGE));
        jar.set(names.user, tokens.username, attributes(REFRESH_COOKIE_MAX_AGE));
      }
    },

    /** Deletes them with the attributes they were set with: a __Host- cookie is only replaced by a Secure, Path=/ one. */
    clear(jar: CookieWriter) {
      for (const name of Object.values(names)) jar.set(name, "", attributes(0));
    },

    /** The pre-0.2 `togeda_refresh`, which only requests under /api/auth carry. */
    clearLegacy(jar: CookieWriter) {
      jar.set(LEGACY_REFRESH.name, "", attributes(0, LEGACY_REFRESH.path));
    },
  };
}

export const sessionCookies = createSessionCookies(env.NODE_ENV === "production");

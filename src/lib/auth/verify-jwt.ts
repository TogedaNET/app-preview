import "server-only";
import { createRemoteJWKSet, decodeJwt, jwtVerify, type JWTVerifyGetKey } from "jose";
import { env } from "~/env.js";
import { cognitoRegion } from "./cognito";

export interface VerifiedUser {
  sub: string;
  /** The Cognito "username" claim: the id the backend keys users on (club.owner.id, MiniUser.id). */
  username: string;
}

export interface VerifiedAccessToken {
  user: VerifiedUser;
  /** The token's `exp`, in seconds since the epoch. */
  expiresAt: number;
}

/**
 * A checker for Cognito access tokens: the signature (RS256 only), the issuer and `exp`, and then
 * that it is an access token (`token_use`) issued to one of our app clients (`client_id`).
 * Cognito ID tokens and tokens of other app clients in the same pool are refused.
 */
export function createAccessTokenVerifier(options: {
  keys: JWTVerifyGetKey;
  issuer: string;
  clientIds: readonly string[];
}) {
  return async function verify(token: string): Promise<VerifiedAccessToken | null> {
    try {
      const { payload } = await jwtVerify(token, options.keys, {
        issuer: options.issuer,
        algorithms: ["RS256"],
      });
      if (payload.token_use !== "access") return null;
      if (typeof payload.client_id !== "string" || !options.clientIds.includes(payload.client_id)) return null;
      if (typeof payload.sub !== "string" || !payload.sub) return null;
      if (typeof payload.username !== "string" || !payload.username) return null;
      if (typeof payload.exp !== "number") return null;
      return { user: { sub: payload.sub, username: payload.username }, expiresAt: payload.exp };
    } catch {
      return null;
    }
  };
}

const issuer = `https://cognito-idp.${cognitoRegion()}.amazonaws.com/${env.COGNITO_USER_POOL_ID}`;

/** The pool's keys are fetched once and cached by jose. */
export const verifyAccessToken = createAccessTokenVerifier({
  keys: createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`)),
  issuer,
  clientIds: [env.COGNITO_CLIENT_ID],
});

/**
 * Who a refused token claims to be from, for the server log: its issuer, client and use. These are
 * not secrets; the token itself never goes in a log.
 */
export function refusedTokenClaims(token: string): { iss: unknown; client_id: unknown; token_use: unknown } | null {
  try {
    const { iss, client_id, token_use } = decodeJwt(token);
    return { iss, client_id, token_use };
  } catch {
    return null;
  }
}

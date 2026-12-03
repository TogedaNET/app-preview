import "server-only";
import { createHmac } from "crypto";
import { z } from "zod";
import { env } from "~/env.js";

// Cognito isn't the Togeda backend, so these stay plain fetch (CLAUDE.md rule 2).
const TIMEOUT_MS = 10_000;

/** A Cognito refusal: `code` is its `__type` (NotAuthorizedException, UserNotConfirmedException, …). */
export class CognitoError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
    this.name = "CognitoError";
  }
}

export function computeSecretHash(username: string): string {
  return createHmac("sha256", env.COGNITO_CLIENT_SECRET)
    .update(username + env.COGNITO_CLIENT_ID)
    .digest("base64");
}

/** The pool's region: the part of its id before the underscore (eu-central-1_AbC → eu-central-1). */
export function cognitoRegion(): string {
  const [region] = env.COGNITO_USER_POOL_ID.split("_");
  if (!region) throw new Error("COGNITO_USER_POOL_ID has no region");
  return region;
}

export function cognitoEndpoint(): string {
  return `https://cognito-idp.${cognitoRegion()}.amazonaws.com/`;
}

const errorBodySchema = z.object({
  __type: z.string().optional(),
  message: z.string().optional(),
});

async function cognitoRequest(action: string, body: Record<string, unknown>, timeoutMs = TIMEOUT_MS): Promise<unknown> {
  const res = await fetch(cognitoEndpoint(), {
    method: "POST",
    headers: {
      "Content-Type": "application/x-amz-json-1.1",
      "X-Amz-Target": `AWSCognitoIdentityProviderService.${action}`,
    },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
  });
  const data: unknown = await res.json().catch(() => ({}));
  if (!res.ok) {
    const parsed = errorBodySchema.safeParse(data);
    const message = (parsed.success ? parsed.data.message : undefined) ?? "Cognito error";
    const code = (parsed.success ? parsed.data.__type : undefined) ?? "UnknownError";
    throw new CognitoError(message, code);
  }
  return data;
}

const authResultSchema = z.object({
  AuthenticationResult: z.object({
    AccessToken: z.string().min(1),
    // Cognito leaves it out of a REFRESH_TOKEN_AUTH answer unless the client rotates refresh tokens.
    RefreshToken: z.string().min(1).optional(),
  }),
});

export type CognitoTokens = { accessToken: string; refreshToken?: string };

function tokensFrom(data: unknown): CognitoTokens {
  const parsed = authResultSchema.safeParse(data);
  // A challenge (NEW_PASSWORD_REQUIRED, …) answers without AuthenticationResult.
  if (!parsed.success) throw new CognitoError("Unexpected Cognito answer", "UnexpectedResponse");
  return {
    accessToken: parsed.data.AuthenticationResult.AccessToken,
    refreshToken: parsed.data.AuthenticationResult.RefreshToken,
  };
}

export async function cognitoSignUp(email: string, password: string) {
  return cognitoRequest("SignUp", {
    ClientId: env.COGNITO_CLIENT_ID,
    SecretHash: computeSecretHash(email),
    Username: email,
    Password: password,
    UserAttributes: [{ Name: "email", Value: email }],
  });
}

export async function cognitoConfirmSignUp(email: string, code: string) {
  return cognitoRequest("ConfirmSignUp", {
    ClientId: env.COGNITO_CLIENT_ID,
    SecretHash: computeSecretHash(email),
    Username: email,
    ConfirmationCode: code,
  });
}

export async function cognitoInitiateAuth(email: string, password: string): Promise<CognitoTokens> {
  return tokensFrom(
    await cognitoRequest("InitiateAuth", {
      AuthFlow: "USER_PASSWORD_AUTH",
      ClientId: env.COGNITO_CLIENT_ID,
      AuthParameters: {
        USERNAME: email,
        PASSWORD: password,
        SECRET_HASH: computeSecretHash(email),
      },
    }),
  );
}

/** `username` is the Cognito username (the access token's `username` claim): SECRET_HASH is computed from it. */
export async function cognitoRefreshAuth(refreshToken: string, username: string): Promise<CognitoTokens> {
  return tokensFrom(
    await cognitoRequest("InitiateAuth", {
      AuthFlow: "REFRESH_TOKEN_AUTH",
      ClientId: env.COGNITO_CLIENT_ID,
      AuthParameters: {
        REFRESH_TOKEN: refreshToken,
        SECRET_HASH: computeSecretHash(username),
      },
    }),
  );
}

/** Revokes a refresh token and the access tokens issued from it (Cognito RevokeToken). */
export async function cognitoRevokeToken(refreshToken: string): Promise<void> {
  await cognitoRequest(
    "RevokeToken",
    {
      Token: refreshToken,
      ClientId: env.COGNITO_CLIENT_ID,
      ClientSecret: env.COGNITO_CLIENT_SECRET,
    },
    5_000,
  );
}

export async function cognitoResendCode(email: string) {
  return cognitoRequest("ResendConfirmationCode", {
    ClientId: env.COGNITO_CLIENT_ID,
    SecretHash: computeSecretHash(email),
    Username: email,
  });
}

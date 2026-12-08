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

/**
 * Emails a password-reset code. iOS asks the backend's `forgotPassword` instead; the web goes
 * straight to Cognito so that `cognitoConfirmForgotPassword` below can too — see its comment.
 * The caller has already checked that the account exists and is not a Google or Apple one.
 */
export async function cognitoForgotPassword(email: string) {
  return cognitoRequest("ForgotPassword", {
    ClientId: env.COGNITO_CLIENT_ID,
    SecretHash: computeSecretHash(email),
    Username: email,
  });
}

/**
 * Sets a new password from a reset code.
 *
 * **Why this does not go through the backend** (decided 2026-12-07): the spec declares
 * `POST /cognito/confirmForgotPassword`'s parameters as `in: query`, `newPassword` among them, so
 * routing this through the backend would put a freshly chosen password in a URL — and URLs land in
 * access logs. That is exactly the objection backend ticket B7 raises about `/cognito/login`, and
 * B7 does not cover this endpoint. Cognito's own action takes a JSON body, so nothing of the
 * password is ever in a URL. It also answers a real error code (`CodeMismatchException`,
 * `ExpiredCodeException`, `InvalidPasswordException`) where the backend would flatten it into one
 * sentence, which is what `passwordResetRefusal` branches on.
 *
 * The two prechecks stay on the backend: only it knows whether an account is a social one.
 */
export async function cognitoConfirmForgotPassword(email: string, password: string, code: string) {
  return cognitoRequest("ConfirmForgotPassword", {
    ClientId: env.COGNITO_CLIENT_ID,
    SecretHash: computeSecretHash(email),
    Username: email,
    Password: password,
    ConfirmationCode: code,
  });
}

/**
 * Changes the signed-in person's password.
 *
 * **Why this does not go through the backend** (the second place the web routes around the same
 * problem; the first is `cognitoConfirmForgotPassword` above). The spec declares
 * `POST /users/changePassword`'s `prevPassword` **and** `newPassword` as `in: query`, and shipping
 * iOS sends them that way (`APIClient.swift:446`), so every call writes both the old and the new
 * password into the backend's access logs in plaintext. Recorded as QA finding §1.7, with a backend
 * ask raised. Cognito's own action takes a JSON body, so neither password is ever in a URL.
 *
 * It also answers a real code — `NotAuthorizedException`, `InvalidPasswordException`,
 * `PasswordHistoryPolicyViolationException` — where the backend flattens everything into one
 * sentence, which is what `changePasswordRefusal` branches on.
 *
 * No `ClientId` and no `SecretHash`: this action is authorised by the access token alone, which must
 * carry the `aws.cognito.signin.user.admin` scope. Tokens from `InitiateAuth` (how `/api/auth/login`
 * signs people in) and the pool tokens the backend's `googleSignIn` returns both do.
 *
 * It does **not** revoke tokens, so the session survives and nobody is signed out. A password
 * *reset* does revoke, which is why 1.1's reset flow ends at `/login`.
 */
export async function cognitoChangePassword(
  accessToken: string,
  previousPassword: string,
  proposedPassword: string,
): Promise<void> {
  await cognitoRequest("ChangePassword", {
    AccessToken: accessToken,
    PreviousPassword: previousPassword,
    ProposedPassword: proposedPassword,
  });
}

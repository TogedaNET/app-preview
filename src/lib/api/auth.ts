import "server-only";
import { env } from "~/env.js";
import { cognitoEndpoint, computeSecretHash } from "~/lib/auth/cognito";

/** Who a backend call acts as. */
export type ApiAuth =
  | { kind: "user"; token: string } // the signed-in person's Cognito access token, from the verified session cookie
  | { kind: "service" } // the read-only service account, for public pages
  | { kind: "none" }; // operations with no security in the spec, such as googleSignIn

interface TokenCache {
  token: string;
  expiresAt: number;
}

let cache: TokenCache | null = null;

/** The read-only service account's access token, cached and refreshed 60 s before it expires. */
export async function getServiceToken(): Promise<string> {
  if (cache && Date.now() < cache.expiresAt - 60_000) {
    return cache.token;
  }

  // Cognito, not the Togeda backend, so it stays a plain fetch.
  const response = await fetch(cognitoEndpoint(), {
    method: "POST",
    headers: {
      "Content-Type": "application/x-amz-json-1.1",
      "X-Amz-Target": "AWSCognitoIdentityProviderService.InitiateAuth",
    },
    body: JSON.stringify({
      AuthFlow: "USER_PASSWORD_AUTH",
      ClientId: env.COGNITO_CLIENT_ID,
      AuthParameters: {
        USERNAME: env.COGNITO_SERVICE_USERNAME,
        PASSWORD: env.COGNITO_SERVICE_PASSWORD,
        SECRET_HASH: computeSecretHash(env.COGNITO_SERVICE_USERNAME),
      },
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Cognito auth failed: ${response.status} ${body}`);
  }

  const data = (await response.json()) as {
    AuthenticationResult: {
      AccessToken: string;
      ExpiresIn: number;
    };
  };
  cache = {
    token: data.AuthenticationResult.AccessToken,
    expiresAt: Date.now() + data.AuthenticationResult.ExpiresIn * 1000,
  };

  return cache.token;
}

import "server-only";
import { NextResponse } from "next/server";
import type { AuthErrorResponse } from "~/lib/app-api/types/auth";
import { CognitoError } from "~/lib/auth/cognito";
import type { AuthRefusal } from "../logic/cognito-errors";

/**
 * Turns a Cognito refusal into the answer a person reads, from the code → copy map in
 * `features/auth/logic/cognito-errors.ts`.
 *
 * Until ticket 1.1 the register, resend and verify routes answered with Cognito's own `err.message`
 * (web-rules.md § Known pre-existing issues). Now an unmapped code gets the route's own `fallback`,
 * and Cognito's wording never reaches the browser. The code is logged so a new one is findable; the
 * message is not, because it can carry an email address or Cognito's internals.
 */
export function cognitoRefused(
  err: unknown,
  map: (code: string, message: string) => AuthRefusal | null,
  fallback: string,
): NextResponse<AuthErrorResponse> | null {
  if (!(err instanceof CognitoError)) return null;
  const refusal = map(err.code, err.message);
  if (!refusal) console.warn(`[auth] unmapped Cognito code: ${err.code}`);
  return NextResponse.json<AuthErrorResponse>(
    refusal
      ? { error: refusal.message, code: refusal.code, next: refusal.next }
      : { error: fallback, code: err.code },
    { status: 400 },
  );
}

/** Rethrows anything that is not a Cognito refusal, so `defineRoute` maps it (bans, 5xx, network). */
export function refusedOrThrow(
  err: unknown,
  map: (code: string, message: string) => AuthRefusal | null,
  fallback: string,
): NextResponse<AuthErrorResponse> {
  const refused = cognitoRefused(err, map, fallback);
  if (!refused) throw err;
  return refused;
}

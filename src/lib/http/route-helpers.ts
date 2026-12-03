import "server-only";
import { NextResponse } from "next/server";
import type { ZodType, ZodTypeDef } from "zod";
import { env } from "~/env.js";
import { isAccountBlocked, isBan, TogedaApiError } from "~/lib/api/errors";
import { BAN_FALLBACK_MESSAGE } from "~/lib/app-api/errors";
import type { ErrorResponse } from "~/lib/app-api/types/common";

/** A 400 with a message for the person. */
export const badRequest = (error: string) => NextResponse.json<ErrorResponse>({ error }, { status: 400 });

/** `raw` checked against `schema`: the parsed data, or the 400 to answer with zod's messages joined. */
export function validate<T>(
  schema: ZodType<T, ZodTypeDef, unknown>,
  raw: unknown,
): { data: T; error?: never } | { error: NextResponse<ErrorResponse>; data?: never } {
  const result = schema.safeParse(raw);
  if (result.success) return { data: result.data };
  return { error: badRequest(result.error.issues.map((i) => i.message).join(", ")) };
}

/**
 * The response for a failed backend call in a route handler (`defineRoute` calls it).
 * - A club or event ban: 403 with the backend's message, or iOS's own words, whatever
 *   `forwardMessage` says (iOS AppError.banMessage shows it on every screen).
 * - An account or device block: 403 with `code` and `caseId`, which the person's /blocked page needs.
 * - Any other TogedaApiError: the backend's status (5xx becomes 502) with `{ error, code }`. `error`
 *   is the backend's message when `forwardMessage` is true and it sent one, else `fallback`.
 *   In development, `debugMessage` adds what the backend said.
 * - Anything else (network failure, timeout): `{ error: fallback }` with 500.
 */
export function routeError(
  err: unknown,
  fallback: string,
  { forwardMessage }: { forwardMessage: boolean },
): NextResponse<ErrorResponse> {
  if (isBan(err)) return backendFailure(err, { error: err.backendMessage ?? BAN_FALLBACK_MESSAGE, code: err.errorCode });
  if (isAccountBlocked(err)) return backendFailure(err, { error: fallback, code: err.errorCode, caseId: err.caseId });
  if (err instanceof TogedaApiError) {
    return backendFailure(err, { error: forwardMessage ? (err.backendMessage ?? fallback) : fallback, code: err.errorCode });
  }
  return NextResponse.json<ErrorResponse>({ error: fallback }, { status: 500 });
}

/** The backend's status (5xx becomes 502), with what it said added in development. */
function backendFailure(err: TogedaApiError, body: ErrorResponse): NextResponse<ErrorResponse> {
  if (env.NODE_ENV === "development") {
    body.debugMessage = `${err.message}: ${err.debugMessage ?? err.backendMessage ?? "no message"}`;
  }
  return NextResponse.json<ErrorResponse>(body, { status: err.status >= 500 ? 502 : err.status });
}

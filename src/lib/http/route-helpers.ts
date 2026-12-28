import "server-only";
import { NextResponse } from "next/server";
import type { ZodType, ZodTypeDef } from "zod";
import { env } from "~/env.js";
import { isAccountBlocked, isBan, TogedaApiError } from "~/lib/api/errors";
import { type CookieReader, recordBlockCase } from "~/lib/auth/block-case";
import { sessionCookies } from "~/lib/auth/cookies";
import { BAN_FALLBACK_MESSAGE } from "~/lib/app-api/errors";
import type { ErrorResponse } from "~/lib/app-api/types/common";

/** A 400 with a message for the person. */
export const badRequest = (error: string) => NextResponse.json<ErrorResponse>({ error }, { status: 400 });

/**
 * Marks an issue zod worded for itself. Zod uses this map only where the schema gave no message of
 * its own, so an issue still carrying the sentinel is one nobody wrote for a person to read.
 */
const ZOD_WORDED = "\u0000zod";

/**
 * `raw` checked against `schema`: the parsed data, or the 400 to answer.
 *
 * Only a message **we** wrote travels to the person — `.refine(…, "Please use only letters for your
 * name.")`, `.min(1, "Pick at least one ticket")`. Zod's own wording ("Expected string, received
 * null") is developer text that names our field types, and it must never reach a screen; the answer
 * then carries no message at all, and each caller shows its own copy for the thing that failed.
 */
export function validate<T>(
  schema: ZodType<T, ZodTypeDef, unknown>,
  raw: unknown,
): { data: T; error?: never } | { error: NextResponse<ErrorResponse>; data?: never } {
  const result = schema.safeParse(raw, { errorMap: () => ({ message: ZOD_WORDED }) });
  if (result.success) return { data: result.data };
  const ours = result.error.issues.map((i) => i.message).filter((message) => message !== ZOD_WORDED);
  return {
    error: ours.length
      ? badRequest(ours.join(", "))
      : NextResponse.json<ErrorResponse>({}, { status: 400 }),
  };
}

/** Who the refused call was made as, so a block can be recorded against them (ticket 1.6). */
export type BlockedBy = {
  /** The request's cookies, to keep the identity already stored. */
  cookies: CookieReader;
  /** From the **verified** session, never a request body. Absent when the route needs no session. */
  userId?: string;
};

/**
 * The response for a failed backend call in a route handler (`defineRoute` calls it).
 * - A club or event ban: 403 with the backend's message, or iOS's own words, whatever
 *   `forwardMessage` says (iOS AppError.banMessage shows it on every screen).
 * - An account or device block: 403 with `code` and `caseId`, which the person's /blocked page needs.
 *   This is also where the block is **acted on** (ticket 1.6), because it is the one place that
 *   already recognises one, with the verified session still in hand: the case goes into the
 *   `togeda_block` cookie and the session cookies are cleared. iOS does both in `handleBlock` plus
 *   `presentBlockCase` (`AuthService.swift:110`, `ContentViewModel.swift:86`). Idempotent: every
 *   refused call in flight writes the same values.
 * - Any other TogedaApiError: the backend's status (5xx becomes 502) with `{ error, code }`. `error`
 *   is the backend's message when `forwardMessage` is true and it sent one, else `fallback`.
 *   In development, `debugMessage` adds what the backend said.
 * - Anything else (network failure, timeout): `{ error: fallback }` with 500.
 */
export function routeError(
  err: unknown,
  fallback: string,
  { forwardMessage, blockedBy }: { forwardMessage: boolean; blockedBy?: BlockedBy },
): NextResponse<ErrorResponse> {
  if (isBan(err)) return backendFailure(err, { error: err.backendMessage ?? BAN_FALLBACK_MESSAGE, code: err.errorCode });
  if (isAccountBlocked(err)) {
    const res = backendFailure(err, { error: fallback, code: err.errorCode, caseId: err.caseId });
    if (blockedBy && err.caseId) {
      recordBlockCase(blockedBy.cookies, res.cookies, { caseId: err.caseId, userId: blockedBy.userId });
      // The block cookie is a different name, so this leaves it alone — which is how the case
      // survives the sign-out, as iOS's keychain does.
      sessionCookies.clear(res.cookies);
      sessionCookies.clearLegacy(res.cookies);
    }
    return res;
  }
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

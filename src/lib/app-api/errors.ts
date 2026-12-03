// Reading a failed /api answer the way iOS reads the backend's (AppError.banMessage, AuthBlockedError).
// Branches on status and code only, never on message text.
import type { AppApiResult } from "./core";
import type { ErrorResponse } from "./types/common";

type FailedAnswer = { ok: false; status: number; data: { error?: string; code?: string; caseId?: string } };

/**
 * A route's refusal, thrown, so TanStack Query sees the failure (ARCHITECTURE §5). It has the shape
 * of a failed answer, so the readers below take it as it is.
 */
export class AppApiError extends Error {
  readonly ok = false;
  readonly status: number;
  readonly data: ErrorResponse;

  constructor(status: number, data: ErrorResponse) {
    super(`The route answered ${status}`);
    this.name = "AppApiError";
    this.status = status;
    this.data = data;
  }
}

/** The answer's data, or an AppApiError for a refusal. For query functions. */
export function unwrap<T>(result: AppApiResult<T>): T {
  if (result.ok) return result.data;
  throw new AppApiError(result.status, result.data);
}

const BAN_CODES: readonly string[] = ["BANNED_FROM_CLUB", "BANNED_FROM_EVENT"];

export const BAN_FALLBACK_MESSAGE = "You were removed and can't join again.";

/** Removed and banned from this club or event: the message to show, else null. */
export function banMessage(answer: FailedAnswer): string | null {
  if (answer.status !== 403 || !answer.data.code || !BAN_CODES.includes(answer.data.code)) return null;
  return answer.data.error ?? BAN_FALLBACK_MESSAGE;
}

/**
 * The account or device itself is blocked: sign out. As iOS's AuthenticationMiddleware decides it:
 * a 403 that carries a block case and a code that isn't a club or event ban. Today's codes are
 * ACCOUNT_BANNED and DEVICE_BLOCKED; the spec says to treat an unknown one as a block too. Other 403
 * codes (CLUB_MEMBERSHIP_REQUIRED, …) come without a case and are ordinary refusals.
 */
export function isAccountBlocked(answer: FailedAnswer): boolean {
  const { code, caseId } = answer.data;
  return answer.status === 403 && !!caseId && !!code && !BAN_CODES.includes(code);
}

// What to tell the user when one of our /api routes refused (iOS EventJoinModel.message(for:)).
// Branches on status and code, never on message text.

/** A ban's own message; the server's explanation for a 400; otherwise `fallback`. */
export function failureMessage(res: FailedAnswer, fallback: string): string {
  const ban = banMessage(res);
  if (ban) return ban;
  if (res.status === 400 && res.data.error) return res.data.error;
  return fallback;
}

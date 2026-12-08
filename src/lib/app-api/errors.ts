// Reading a failed /api answer the way iOS reads the backend's (AppError.banMessage, AuthBlockedError).
// Branches on status and code only, never on message text.
import { BAN_CODES, isBlockedRefusal } from "./block-codes";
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

export const BAN_FALLBACK_MESSAGE = "You were removed and can't join again.";

/** Removed and banned from this club or event: the message to show, else null. */
export function banMessage(answer: FailedAnswer): string | null {
  if (answer.status !== 403 || !answer.data.code || !BAN_CODES.includes(answer.data.code)) return null;
  return answer.data.error ?? BAN_FALLBACK_MESSAGE;
}

/**
 * The account or device itself is blocked: the person is signed out and taken to `/blocked`. As
 * iOS's AuthenticationMiddleware decides it; the rule itself lives in `block-codes.ts`, because
 * `core.ts` raises the block notice from the same rule (ticket 1.6).
 */
export function isAccountBlocked(answer: FailedAnswer): boolean {
  return isBlockedRefusal(answer.status, answer.data.code, answer.data.caseId);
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

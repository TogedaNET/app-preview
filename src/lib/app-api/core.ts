// The browser's typed client for our own /api routes: the shared fetch and request builders.
// Safe for client components. It never talks to the Togeda backend directly; the routes do.
// Each domain file (events.ts, clubs.ts, …) has one function per route.
// The session rides along in httpOnly cookies (same-origin fetch sends them): no token here.
import { isBlockedRefusal } from "./block-codes";
import type { ErrorResponse } from "./types/common";

/** A route's answer: its typed body on success, its error body otherwise. Network failures throw, as fetch does. */
export type AppApiResult<T, E = ErrorResponse> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; data: E };

/**
 * Fired on window when a route answers 401: the session cookie is gone or no longer valid (signed
 * out in another tab, or a refused refresh). SessionProvider listens and shows the person signed out.
 */
export const SESSION_ENDED_EVENT = "togeda:session-ended";

/**
 * Fired on window when a route answers 403 with a block case: this account (or device) is blocked
 * everywhere, not just kept out of one club or event. The route has already recorded the case and
 * cleared the session cookies; `BlockGate` listens and takes the person to `/blocked` (ticket 1.6).
 *
 * iOS raises its blocked cover from the networking middleware, for the same reason: every call can
 * be the one that meets the wall (`APIClient.swift:110-125`).
 */
export const ACCOUNT_BLOCKED_EVENT = "togeda:account-blocked";

export async function call<T, E = ErrorResponse>(path: string, init: RequestInit = {}): Promise<AppApiResult<T, E>> {
  const res = await fetch(path, init);
  if (res.ok) {
    // The one trusted boundary: the route declares this same T with NextResponse.json<T>().
    // A body that isn't JSON throws here, as res.json() always has.
    const data = (await res.json()) as T;
    return { ok: true, status: res.status, data };
  }
  if (res.status === 401 && typeof window !== "undefined") window.dispatchEvent(new Event(SESSION_ENDED_EVENT));
  // An error body that isn't JSON (an unhandled crash page) reads as an empty error.
  const data = (await res.json().catch(() => ({}))) as E;
  // Every call can be the one that meets the block wall, so the notice goes out from here rather
  // than from each call site. The call still returns its refusal: the five flows that already read
  // `isAccountBlocked` keep showing their own page until the navigation lands.
  // The route has already cleared the session cookies, so the session really has ended: that event
  // goes out too, and SessionProvider shows the person signed out exactly as it does on a 401.
  if (res.status === 403 && typeof window !== "undefined" && isBlockedAnswerBody(data)) {
    window.dispatchEvent(new Event(SESSION_ENDED_EVENT));
    window.dispatchEvent(new Event(ACCOUNT_BLOCKED_EVENT));
  }
  return { ok: false, status: res.status, data };
}

/**
 * A route that answers bytes rather than JSON (the media photo route). Same contract as `call`,
 * including the 401 handling, with a `Blob` in place of the parsed body.
 */
export async function callBlob<E = ErrorResponse>(
  path: string,
  init: RequestInit = {},
): Promise<AppApiResult<Blob, E>> {
  const res = await fetch(path, init);
  if (res.ok) return { ok: true, status: res.status, data: await res.blob() };
  if (res.status === 401 && typeof window !== "undefined") window.dispatchEvent(new Event(SESSION_ENDED_EVENT));
  const data = (await res.json().catch(() => ({}))) as E;
  return { ok: false, status: res.status, data };
}

export const postJson = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export const q = encodeURIComponent;

/** The refusal body of a block, read loosely: `data` is the route's declared error type, not ours. */
function isBlockedAnswerBody(data: unknown): boolean {
  if (typeof data !== "object" || data === null) return false;
  const body = data as { code?: unknown; caseId?: unknown };
  return isBlockedRefusal(403, body.code, body.caseId);
}

// The browser's typed client for our own /api routes: the shared fetch and request builders.
// Safe for client components. It never talks to the Togeda backend directly; the routes do.
// Each domain file (events.ts, clubs.ts, …) has one function per route.
// The session rides along in httpOnly cookies (same-origin fetch sends them): no token here.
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

export async function call<T, E = ErrorResponse>(
  path: string,
  init: RequestInit = {},
  // Statuses the route answers with a success body even though they aren't 2xx (join: 409).
  successStatuses: readonly number[] = [],
): Promise<AppApiResult<T, E>> {
  const res = await fetch(path, init);
  if (res.ok || successStatuses.includes(res.status)) {
    // The one trusted boundary: the route declares this same T with NextResponse.json<T>().
    // A body that isn't JSON throws here, as res.json() always has.
    const data = (await res.json()) as T;
    return { ok: true, status: res.status, data };
  }
  if (res.status === 401 && typeof window !== "undefined") window.dispatchEvent(new Event(SESSION_ENDED_EVENT));
  // An error body that isn't JSON (an unhandled crash page) reads as an empty error.
  const data = (await res.json().catch(() => ({}))) as E;
  return { ok: false, status: res.status, data };
}

export const postJson = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export const q = encodeURIComponent;

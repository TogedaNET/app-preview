// The banned lists of one event or one club, and unbanning (ticket 3.4). One function per route;
// safe for client components. The session rides along in the cookie, so nothing here takes a token,
// and the person being unbanned is always a path segment.
import { call, q } from "./core";
import type { SuccessResponse } from "./types/common";
import type { BansResponse } from "./types/moderation";

/** Event and club read and write the same two shapes, so one client serves both scopes. */
export type BanScope = "event" | "club";

const bans = (scope: BanScope, id: string) => `/api/${scope === "event" ? "events" : "clubs"}/${q(id)}/bans`;

export const bansApi = {
  /** Host and co-host for an event, admin for a club; the route answers not-found to anyone else. */
  list: (scope: BanScope, id: string, page: number, size: number, signal?: AbortSignal) =>
    call<BansResponse>(`${bans(scope, id)}?page=${page}&size=${size}`, { signal }),

  /** Lets them join again. */
  unban: (scope: BanScope, id: string, userId: string) =>
    call<SuccessResponse>(`${bans(scope, id)}/${q(userId)}`, { method: "DELETE" }),
};

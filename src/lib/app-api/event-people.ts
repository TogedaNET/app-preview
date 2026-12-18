// The people on one event: participants, join requests and the waitlist, plus every host action on
// them. One function per route; safe for client components. The session rides along in the cookie,
// so nothing here takes a token, and the person acted on is always a path segment.
import { call, postJson, q } from "./core";
import type { SuccessResponse } from "./types/common";
import type {
  CheckInRequest,
  EventJoinRequestsResponse,
  EventParticipantsResponse,
  EventWaitlistResponse,
  LocationStatus,
  ParticipantRowResponse,
} from "./types/events";

const event = (eventId: string) => `/api/events/${q(eventId)}`;
const participant = (eventId: string, userId: string) => `${event(eventId)}/participants/${q(userId)}`;
const paging = (page: number, size: number) => `page=${page}&size=${size}`;

export const eventPeopleApi = {
  /** All participants, the mutual friends among them, or a search across them. */
  participants: (
    eventId: string,
    options: { page: number; size: number; tab: "all" | "mutual"; query?: string },
    signal?: AbortSignal,
  ) =>
    call<EventParticipantsResponse>(
      `${event(eventId)}/participants?${paging(options.page, options.size)}&tab=${options.tab}` +
        (options.query ? `&q=${q(options.query)}` : ""),
      { signal },
    ),

  /** The people who asked to join. Host and co-host only. */
  joinRequests: (eventId: string, page: number, size: number, signal?: AbortSignal) =>
    call<EventJoinRequestsResponse>(`${event(eventId)}/requests?${paging(page, size)}`, { signal }),

  /** The people queued for a full open event. Host and co-host only. */
  waitlist: (eventId: string, page: number, size: number, signal?: AbortSignal) =>
    call<EventWaitlistResponse>(`${event(eventId)}/waitlist?${paging(page, size)}`, { signal }),

  /** Arrived, Not Shown or back to NONE. */
  setArrival: (eventId: string, userId: string, status: LocationStatus) =>
    call<SuccessResponse>(`${participant(eventId, userId)}/status`, postJson({ status })),

  /** Checks in the people on their tickets; answers their updated row. */
  checkIn: (eventId: string, userId: string, body: CheckInRequest) =>
    call<ParticipantRowResponse>(`${participant(eventId, userId)}/check-in`, postJson(body)),

  addCoHost: (eventId: string, userId: string) =>
    call<SuccessResponse>(`${participant(eventId, userId)}/co-host`, { method: "POST" }),

  removeCoHost: (eventId: string, userId: string) =>
    call<SuccessResponse>(`${participant(eventId, userId)}/co-host`, { method: "DELETE" }),

  /** Free events only. `ban` is always sent: the backend's own default is to ban. */
  remove: (eventId: string, userId: string, ban: boolean) =>
    call<SuccessResponse>(`${participant(eventId, userId)}?ban=${ban ? "true" : "false"}`, { method: "DELETE" }),

  /** Paid events only: refunds them and takes them off the event. */
  refund: (eventId: string, userId: string, ban: boolean) =>
    call<SuccessResponse>(`${participant(eventId, userId)}/refund`, postJson({ ban })),

  decideRequest: (eventId: string, userId: string, action: "ACCEPT" | "DENY") =>
    call<SuccessResponse>(`${event(eventId)}/requests/${q(userId)}`, postJson({ action })),

  applyNoShows: (eventId: string) => call<SuccessResponse>(`${event(eventId)}/no-shows`, { method: "POST" }),
};

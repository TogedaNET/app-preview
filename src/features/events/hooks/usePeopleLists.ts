"use client";

import { usePagedList } from "~/hooks/usePagedList";
import { eventPeopleApi } from "~/lib/app-api/event-people";
import { unwrap } from "~/lib/app-api/errors";
import { PEOPLE_PAGE_SIZE } from "~/lib/app-api/schemas/events";
import type { JoinRequestRow, ParticipantRow, PersonRowData } from "~/lib/app-api/types/events";
import { eventKeys } from "~/lib/query/keys";

/**
 * The event's people, page by page, at iOS's size of 15 (`EventViewModel.swift:46-48`).
 *
 * All, Mutual and each search text are separate keys, so switching tabs or clearing the search does
 * not throw away what was already loaded — which is what iOS gets from keeping three arrays in one
 * view model. An overtaken search is cancelled by the cache, so the newest answer wins.
 */
export function useEventParticipants(eventId: string, tab: "all" | "mutual", query: string) {
  return usePagedList<ParticipantRow>({
    key: query ? eventKeys.participantsSearch(eventId, query) : eventKeys.participantsTab(eventId, tab),
    id: (person) => person.id,
    size: PEOPLE_PAGE_SIZE,
    fetchPage: async (page, size, signal) =>
      unwrap(await eventPeopleApi.participants(eventId, { page, size, tab, ...(query ? { query } : {}) }, signal)),
  });
}

/** The people who asked to join. Host and co-host only; the route refuses anyone else. */
export function useEventJoinRequests(eventId: string) {
  return usePagedList<JoinRequestRow>({
    key: eventKeys.joinRequests(eventId),
    id: (request) => request.id,
    size: PEOPLE_PAGE_SIZE,
    fetchPage: async (page, size, signal) => unwrap(await eventPeopleApi.joinRequests(eventId, page, size, signal)),
  });
}

/** The people queued for a full open event. The backend moves them in by itself. */
export function useEventWaitlist(eventId: string) {
  return usePagedList<PersonRowData>({
    key: eventKeys.waitlist(eventId),
    id: (person) => person.id,
    size: PEOPLE_PAGE_SIZE,
    fetchPage: async (page, size, signal) => unwrap(await eventPeopleApi.waitlist(eventId, page, size, signal)),
  });
}

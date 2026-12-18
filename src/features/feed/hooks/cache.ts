"use client";

// Changing the feed rows already in the cache, so a card answers at once and the list is not read
// again from page 0 (SPEC rules 14, 15). The rules for the plain lists are in ../logic/rows.ts; the
// friends feed keeps its event or club inside the row, so it is mapped here.
import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import type { ClubStatusResponse } from "~/lib/app-api/types/clubs";
import type { FeedActivity, FeedClub, FeedEvent } from "~/lib/app-api/types/feed";
import { feedKeys } from "~/lib/query/keys";
import type { Page } from "~/lib/query/paged-list";
import { applyClubStatus, applyEventChange, toggleSaved } from "../logic/rows";

type Pages<T> = InfiniteData<Page<T>, number>;

/** Every events feed in the cache, whatever each one searched for. */
function eventLists(client: QueryClient, change: (pages: readonly Page<FeedEvent>[]) => Page<FeedEvent>[]): void {
  client.setQueriesData<Pages<FeedEvent>>({ queryKey: feedKeys.eventsAll() }, (old) =>
    old ? { ...old, pages: change(old.pages) } : old,
  );
}

/** The friends feed, by what a row is about. Pages and rows it does not touch keep their identity. */
function activityRows(
  client: QueryClient,
  matches: (row: FeedActivity) => boolean,
  change: (row: FeedActivity) => FeedActivity,
): void {
  client.setQueryData<Pages<FeedActivity>>(feedKeys.activity(), (old) =>
    old
      ? {
          ...old,
          pages: old.pages.map((page) =>
            page.items.some(matches)
              ? { ...page, items: page.items.map((row) => (matches(row) ? change(row) : row)) }
              : page,
          ),
        }
      : old,
  );
}

const isEvent = (id: string) => (row: FeedActivity) => row.kind === "event" && row.event.id === id;
const isClub = (id: string) => (row: FeedActivity) => row.kind === "club" && row.club.id === id;

/** The bookmark, in every list that shows this event. */
export function setSavedInCache(client: QueryClient, eventId: string, saved: boolean): void {
  eventLists(client, (pages) => toggleSaved(pages, eventId, saved));
  activityRows(client, isEvent(eventId), (row) =>
    row.kind === "event" ? { ...row, event: { ...row.event, savedByCurrentUser: saved } } : row,
  );
}

/** What a sheet learned about an event, in every list that shows it. */
export function setEventInCache(
  client: QueryClient,
  fresh: Pick<FeedEvent, "id" | "currentUserStatus" | "participantsCount" | "status">,
): void {
  eventLists(client, (pages) => applyEventChange(pages, fresh));
  activityRows(client, isEvent(fresh.id), (row) =>
    row.kind === "event" ? { ...row, event: { ...row.event, ...fresh } } : row,
  );
}

/** What a membership sheet learned about a club, in every list that shows it. */
export function setClubStatusInCache(client: QueryClient, clubId: string, status: ClubStatusResponse): void {
  client.setQueriesData<Pages<FeedClub>>({ queryKey: feedKeys.clubsAll() }, (old) =>
    old ? { ...old, pages: applyClubStatus(old.pages, clubId, status) } : old,
  );
  activityRows(client, isClub(clubId), (row) =>
    row.kind === "club"
      ? { ...row, club: { ...row.club, status, hasTiers: status.hasTiers, membersCount: status.membersCount } }
      : row,
  );
}

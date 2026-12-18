import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import { type TogedaApi, serverApi, serviceApi } from "~/lib/api";
import { TogedaApiError, isAccountBlocked } from "~/lib/api/errors";
import type { Club, MiniUser, Post } from "~/lib/api/types";
import type { EventStatusResponse } from "~/lib/app-api/types/events";
import { toEventViewer } from "~/features/event-join/logic/viewer";

/** A bad or unknown id: the backend answers 404, 400 or a "could not find post" message. */
function isMissingPost(err: unknown): boolean {
  if (!(err instanceof TogedaApiError)) return false;
  if (err.status === 404 || err.status === 400) return true;
  return [err.backendMessage, err.debugMessage].some((m) => m && /could not find post/i.test(m));
}

type EventRead = { api: TogedaApi; event: Post; userId: string | null };

/**
 * The event as this viewer sees it, once per request: the page, its link preview and the status the
 * page hands the browser all read it here, so a signed-in visitor's own `currentUserStatus` costs
 * one call instead of two.
 *
 * A blocked account still gets the page, read as the service account: the browser's own `/api` call
 * then meets the block and `BlockGate` sends them to `/blocked` (ticket 1.6), which is better than
 * an error page that says nothing.
 */
export const getEvent = cache(async (id: string): Promise<EventRead> => {
  const { api, user } = await serverApi();
  try {
    return { api, event: await api.posts.getPostById(id), userId: user?.sub ?? null };
  } catch (err) {
    if (isMissingPost(err)) notFound();
    if (!isAccountBlocked(err)) throw err;
    const service = serviceApi();
    return { api: service, event: await service.posts.getPostById(id), userId: null };
  }
});

export type EventPageData = {
  event: Post;
  /** What the browser starts with, for a signed-in viewer. */
  status: EventStatusResponse | null;
  participants: MiniUser[];
  club: Club | null;
  /** Friends in common who are in it; null when nobody is signed in or the read failed. */
  mutuals: number | null;
  /** People asking to join, or waiting for a place. */
  waiting: number;
};

/** One page of participants, the size iOS asks for. */
const PARTICIPANTS_PAGE = { pageNumber: 0, pageSize: 20 } as const;
/** Only `listCount` is wanted, so one row is enough (iOS asks for a page of 1). */
const COUNT_ONLY = { pageNumber: 0, pageSize: 1 } as const;

/**
 * Everything the event page draws, in the five parallel reads iOS makes on appear
 * (`EventView.fetchAllOnAppear`). Only the event itself is fatal; each of the others leaves its own
 * part of the page empty.
 *
 * The counts are read only for a signed-in visitor, as on iOS: a signed-out one is shown what the
 * event itself carries and nothing more.
 */
export async function getEventPage(id: string): Promise<EventPageData> {
  const { api, event, userId } = await getEvent(id);

  const [participants, club, mutuals, waiting, clubBanned] = await Promise.all([
    api.posts
      .getPostParticipants(id, PARTICIPANTS_PAGE)
      .then((page) => page.data.map((entry) => entry.user))
      .catch((): MiniUser[] => []),
    event.clubId ? api.clubs.getClubById(event.clubId).catch((): Club | null => null) : null,
    userId
      ? api.users
          .getMutualFriendsInPost(id, COUNT_ONLY)
          .then((page) => page.listCount)
          .catch((): number | null => null)
      : null,
    userId ? waitingCount(api, event) : 0,
    // The removed caption names the club when it was the club that banned them (EventView.bottomBar).
    event.bannedForCurrentUser === true && event.clubId
      ? api.clubs
          .getClubById(event.clubId)
          .then((c) => c.bannedForCurrentUser === true)
          .catch(() => false)
      : false,
  ]);

  return {
    event,
    status: userId
      ? {
          currentUserStatus: event.currentUserStatus ?? "NONE",
          currentUserRole: event.currentUserRole ?? "NORMAL",
          currentUserArrivalStatus: event.currentUserArrivalStatus ?? "NONE",
          event: toEventViewer(event, userId, clubBanned),
        }
      : null,
    participants,
    club,
    mutuals,
    waiting,
  };
}

/**
 * "N Waiting": the people asking to join an ask-to-join event, or the waitlist of any other
 * (`EventView.swift:1113-1145`). Never fatal — the row simply drops that half.
 */
function waitingCount(api: TogedaApi, event: Post): Promise<number> {
  const read = event.askToJoin
    ? api.posts.getJoinRequestParticipants(event.id, COUNT_ONLY)
    : api.posts.getWaitRequestParticipants(event.id, COUNT_ONLY);
  return read.then((page) => page.listCount).catch(() => 0);
}

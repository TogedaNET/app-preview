import "server-only";
import type { TogedaApi } from "~/lib/api";
import type { EventStatusResponse } from "~/lib/app-api/types/events";
import { toEventViewer } from "../logic/viewer";

/**
 * The event as the viewer sees it: what `/api/events/[eventId]/status` answers, and what the event page
 * prefetches for a signed-in visitor. `api` acts as that viewer; `username` is theirs.
 */
export async function getEventStatus(api: TogedaApi, username: string, eventId: string): Promise<EventStatusResponse> {
  const post = await api.posts.getPostById(eventId);
  // The removed caption names the club when the club banned them (EventView.bottomBar).
  let clubBanned = false;
  if (post.bannedForCurrentUser === true && post.clubId) {
    clubBanned = await api.clubs
      .getClubById(post.clubId)
      .then((club) => club.bannedForCurrentUser === true)
      .catch(() => false);
  }
  return {
    // The spec requires currentUserStatus, but this read has always defaulted it.
    currentUserStatus: post.currentUserStatus ?? "NONE",
    currentUserRole: post.currentUserRole ?? "NORMAL",
    currentUserArrivalStatus: post.currentUserArrivalStatus ?? "NONE",
    event: toEventViewer(post, username, clubBanned),
  };
}

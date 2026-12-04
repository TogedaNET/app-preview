import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import { serviceApi } from "~/lib/api";
import { TogedaApiError } from "~/lib/api/errors";
import type { Club, MiniUser, Post } from "~/lib/api/types";

/** A bad or unknown id: the backend answers 404, 400 or a "could not find post" message. */
function isMissingPost(err: unknown): boolean {
  if (!(err instanceof TogedaApiError)) return false;
  if (err.status === 404 || err.status === 400) return true;
  return [err.backendMessage, err.debugMessage].some((m) => m && /could not find post/i.test(m));
}

/**
 * The event, read as the service account; a missing one is not found. Once per request: the page
 * and its link preview (generateMetadata) share it.
 */
export const getEvent = cache(async (id: string): Promise<Post> => {
  try {
    return await serviceApi().posts.getPostById(id);
  } catch (err) {
    if (isMissingPost(err)) notFound();
    throw err;
  }
});

/** The event page's data, read as the service account: the event, then its first participants and its club. */
export async function getEventPage(id: string): Promise<{ event: Post; participants: MiniUser[]; club: Club | null }> {
  const api = serviceApi();
  const event = await getEvent(id);

  // Ticket types are shown only in the join sheet, priced for the viewer (iOS: a price row here).
  const [participants, club] = await Promise.all([
    api.posts
      .getPostParticipants(id, { pageNumber: 0, pageSize: 20 })
      .then((page) => page.data.map((entry) => entry.user))
      .catch((): MiniUser[] => []),
    // The event's club, for its card. Never fatal.
    event.clubId ? api.clubs.getClubById(event.clubId).catch((): Club | null => null) : Promise.resolve(null),
  ]);

  return { event, participants, club };
}

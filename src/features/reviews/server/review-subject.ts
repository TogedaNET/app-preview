import "server-only";
import { notFound } from "next/navigation";
import type { TogedaApi } from "~/lib/api";
import { TogedaApiError } from "~/lib/api/errors";
import { reviewAccess, type ReviewAccess } from "../logic/entry";

/** What the review page needs: the event's face, and which step this person starts on. */
export type ReviewSubjectPage = {
  eventId: string;
  title: string;
  /** The event's first photo, which step one shows above the title. */
  image: string | null;
  access: ReviewAccess;
};

/** A bad or unknown id: the backend answers 404, 400, or a "could not find post" message. */
function isMissingPost(err: unknown): boolean {
  if (!(err instanceof TogedaApiError)) return false;
  if (err.status === 404 || err.status === 400) return true;
  return [err.backendMessage, err.debugMessage].some((m) => m && /could not find post/i.test(m));
}

/**
 * The event as the person about to review it sees it (iOS re-reads the post before pushing the
 * flow, `ParticipantsEventReview.swift:22`, rather than trusting the notification's copy).
 *
 * It reads the post rather than `readPeopleContext`, because this screen needs two things the people
 * screens don't — the first photo and the participant count — and one read answers all of it.
 *
 * `viewerId` is the token's `username`: the claim the backend keys people on, not `sub`.
 */
export async function getReviewSubject(
  api: TogedaApi,
  viewerId: string,
  eventId: string,
): Promise<ReviewSubjectPage> {
  const post = await api.posts.getPostById(eventId).catch((err: unknown) => {
    if (isMissingPost(err)) notFound();
    throw err;
  });

  return {
    eventId: post.id,
    title: post.title,
    image: post.images[0] ?? null,
    access: reviewAccess({
      role: post.currentUserRole ?? "NORMAL",
      status: post.status,
      participating: post.currentUserStatus === "PARTICIPATING",
      participantsCount: post.participantsCount,
    }),
  };
}

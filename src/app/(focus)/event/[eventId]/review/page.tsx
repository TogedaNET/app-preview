import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TopBar } from "~/components/layout/TopBar";
import { StateScreen } from "~/components/states/StateScreen";
import { ReviewFlow } from "~/features/reviews/components/ReviewFlow";
import { getReviewSubject } from "~/features/reviews/server/review-subject";
import { serverApi } from "~/lib/api";
import { requireSession } from "~/lib/auth/session";
import { eventPath } from "~/lib/links/urls";
import { id as idSchema } from "~/lib/validation/params";

/** One person's review of one event: never a page to find in a search. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

type Params = Promise<{ eventId: string }>;

/**
 * Rating an event that has ended (iOS `EventReviewView` → `RateParticipantsView`), as a `(focus)`
 * route: iOS presents it as a pushed flow with an X, and the web's equivalent is a full-screen task
 * with no navigation around it.
 *
 * iOS arrives here from a notification row the backend sends to exactly the right people, so it
 * checks nothing. A web address can be typed, so the gate is here: a session, an event that exists,
 * and somebody who was actually at it, on an event that has actually ended
 * (`features/reviews/logic/entry.ts`, SPEC decision D1). The route behind Finish re-checks all of
 * it: a gate only the page enforces is not a gate.
 *
 * The entries are the event page's Review button and, from ticket 6.2, the notification row. iOS's
 * `togedaapp://review?id=` deep link is **not** ported: it pushes the notifications screen with a
 * cover that always reads "Something went wrong..." (`URLHandler.swift:179-196`).
 */
export default async function Page({ params }: { params: Params }) {
  const { eventId } = await params;
  if (!idSchema.safeParse(eventId).success) notFound();
  await requireSession(`${eventPath(eventId)}/review`);

  const { api, user } = await serverApi();
  if (!user) notFound();
  const subject = await getReviewSubject(api, user.username, eventId);

  if (subject.access === "notYours" || subject.access === "notEnded") {
    return (
      <>
        <TopBar title="Rating" titleAs="p" close={eventPath(eventId)} />
        <StateScreen
          icon={subject.access === "notEnded" ? "clock" : "no-symbol"}
          title={subject.access === "notEnded" ? "This event hasn't ended yet." : "Nothing to review here."}
          message={
            subject.access === "notEnded"
              ? "You can review it once it's over."
              : "Only the people who went can review this event."
          }
        />
      </>
    );
  }

  return (
    <ReviewFlow
      eventId={subject.eventId}
      viewerId={user.username}
      title={subject.title}
      image={subject.image}
      access={subject.access}
    />
  );
}

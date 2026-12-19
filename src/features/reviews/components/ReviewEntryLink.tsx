import Link from "next/link";
import { PILL } from "~/features/events/components/EventTopBarActions";
import { eventPath } from "~/lib/links/urls";
import { canReview, type ReviewSubject } from "../logic/entry";

/**
 * The event page's way into the rating flow (SPEC adaptation A6).
 *
 * iOS has no such button: there, the flow is only ever reached from a notification row the backend
 * sends to exactly the right people, and the web's notifications are ticket 6.2. So until then this
 * is the only entry, shown to whoever the flow has something for.
 *
 * Nothing on the event says whether they have already reviewed it, so the button stays after they
 * have: a second Finish is answered as already done rather than as an error.
 *
 * `subject` is null for a signed-out visitor, who has nothing to review.
 */
export function ReviewEntryLink({ eventId, subject }: { eventId: string; subject: ReviewSubject | null }) {
  if (!subject || !canReview(subject)) return null;
  return (
    <Link href={`${eventPath(eventId)}/review`} className={PILL}>
      Review
    </Link>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { EventParticipants } from "~/features/events/components/people/EventParticipants";
import { getPeopleContext, readNoShowsApplied } from "~/features/events/server/people";
import { serverApi } from "~/lib/api";
import { requireSession } from "~/lib/auth/session";
import { eventPath } from "~/lib/links/urls";
import { id as idSchema } from "~/lib/validation/params";

/** A host tool, not a page anyone should find in a search. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

type Params = Promise<{ eventId: string }>;

/**
 * Participants (iOS `UsersListView`). Signed in only: the `(main)` layout swaps the navigation for a
 * slim bar but turns nobody away, so a page that shows a person's own view of an event says so
 * itself (the rule ticket 1.7 set and 1.10 found the gap in).
 *
 * The viewer's role and the event's facts are read here, on the server, so the first paint already
 * knows which actions exist — the same way iOS arrives with the whole post in hand.
 */
export default async function Page({ params }: { params: Params }) {
  const { eventId } = await params;
  if (!idSchema.safeParse(eventId).success) notFound();
  await requireSession(`${eventPath(eventId)}/participants`);

  const { api, user } = await serverApi();
  if (!user) notFound();
  const context = await getPeopleContext(api, user.username, eventId);
  // Only a host of an ended event can apply the no-shows, so only then is it worth a read.
  const noShowsApplied =
    context.viewer.role === "HOST" && context.status === "HAS_ENDED"
      ? await readNoShowsApplied(api, eventId)
      : true;

  return (
    <>
      <TopBar title="Participants" back={eventPath(eventId)} />
      <PageContainer className="py-6">
        <EventParticipants context={context} noShowsApplied={noShowsApplied} />
      </PageContainer>
    </>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { JoinRequestsList } from "~/features/events/components/people/JoinRequestsList";
import { isEventStaff } from "~/features/events/logic/participant-row";
import { getPeopleContext } from "~/features/events/server/people";
import { serverApi } from "~/lib/api";
import { requireSession } from "~/lib/auth/session";
import { eventPath } from "~/lib/links/urls";
import { id as idSchema } from "~/lib/validation/params";

export const metadata: Metadata = { robots: { index: false, follow: false } };

type Params = Promise<{ eventId: string }>;

/**
 * Event Join Requests (iOS `UserJoinRequestsView`). Host and co-host only: anyone else gets this
 * segment's not-found, because iOS has no screen for them and a "you can't see this" page would tell
 * a stranger the event has requests at all.
 */
export default async function Page({ params }: { params: Params }) {
  const { eventId } = await params;
  if (!idSchema.safeParse(eventId).success) notFound();
  await requireSession(`${eventPath(eventId)}/requests`);

  const { api, user } = await serverApi();
  if (!user) notFound();
  const context = await getPeopleContext(api, user.username, eventId);
  if (!isEventStaff(context.viewer)) notFound();

  return (
    <>
      <TopBar title="Event Join Requests" back={`${eventPath(eventId)}/participants`} />
      <PageContainer className="py-6">
        <JoinRequestsList eventId={eventId} />
      </PageContainer>
    </>
  );
}

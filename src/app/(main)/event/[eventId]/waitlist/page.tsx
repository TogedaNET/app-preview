import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { WaitlistList } from "~/features/events/components/people/WaitlistList";
import { isEventStaff } from "~/features/events/logic/participant-row";
import { getPeopleContext } from "~/features/events/server/people";
import { serverApi } from "~/lib/api";
import { requireSession } from "~/lib/auth/session";
import { eventPath } from "~/lib/links/urls";
import { id as idSchema } from "~/lib/validation/params";

export const metadata: Metadata = { robots: { index: false, follow: false } };

type Params = Promise<{ eventId: string }>;

/**
 * Waiting List (iOS `UserWaitingListView`). Host and co-host only, as for the join requests: anyone
 * else gets this segment's not-found, because iOS has no screen for them and a "you can't see this"
 * page would tell a stranger who is queued for the event.
 */
export default async function Page({ params }: { params: Params }) {
  const { eventId } = await params;
  if (!idSchema.safeParse(eventId).success) notFound();
  await requireSession(`${eventPath(eventId)}/waitlist`);

  const { api, user } = await serverApi();
  if (!user) notFound();
  const context = await getPeopleContext(api, user.username, eventId);
  if (!isEventStaff(context.viewer)) notFound();

  return (
    <>
      <TopBar title="Waiting List" back={`${eventPath(eventId)}/participants`} />
      <PageContainer className="py-6">
        <WaitlistList eventId={eventId} />
      </PageContainer>
    </>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { BannedList } from "~/features/moderation/components/BannedList";
import { viewerManagesBans } from "~/features/moderation/server/bans";
import { serverApi } from "~/lib/api";
import { requireSession } from "~/lib/auth/session";
import { eventPath } from "~/lib/links/urls";
import { id as idSchema } from "~/lib/validation/params";

export const metadata: Metadata = { robots: { index: false, follow: false } };

type Params = Promise<{ eventId: string }>;

/**
 * The event's banned list (iOS `BannedUsersView`, reached from the participants list). Host and
 * co-host only; anyone else gets this segment's not-found, as for the join requests — a page that
 * said "you can't see this" would tell a stranger the event has banned somebody.
 */
export default async function Page({ params }: { params: Params }) {
  const { eventId } = await params;
  if (!idSchema.safeParse(eventId).success) notFound();
  await requireSession(`${eventPath(eventId)}/bans`);

  const { api, user } = await serverApi();
  if (!user) notFound();
  if (!(await viewerManagesBans(api, "event", eventId))) notFound();

  return (
    <>
      <TopBar title="Banned" back={`${eventPath(eventId)}/participants`} />
      <PageContainer className="py-6">
        <BannedList scope="event" id={eventId} />
      </PageContainer>
    </>
  );
}

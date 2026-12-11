import type { Metadata } from "next";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { UserList } from "~/features/profile/components/UserList";
import { requireSession } from "~/lib/auth/session";
import { userPath } from "~/lib/links/urls";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * All of somebody's events (ticket 1.9, iOS `AllUserEventsView`). The profile's
 * Events strip leads here with View All, and so does its Events count.
 *
 * The owner's privacy is enforced by the route behind the list, not here: this page is the same for
 * everyone, and what comes back is not.
 */
export default async function Page({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  await requireSession(`${userPath(userId)}/events`);

  return (
    <>
      <TopBar title="Events" back={userPath(userId)} />
      <PageContainer className="py-6">
        <UserList userId={userId} kind="events" />
      </PageContainer>
    </>
  );
}

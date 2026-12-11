import type { Metadata } from "next";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { UserList } from "~/features/profile/components/UserList";
import { requireSession } from "~/lib/auth/session";
import { userPath } from "~/lib/links/urls";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * All of somebody's clubs (ticket 1.9, iOS `AllUserGroupsView`). The profile's
 * Clubs strip leads here with View All.
 *
 * The owner's privacy is enforced by the route behind the list, not here: this page is the same for
 * everyone, and what comes back is not.
 */
export default async function Page({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  await requireSession(`${userPath(userId)}/clubs`);

  return (
    <>
      <TopBar title="Clubs" back={userPath(userId)} />
      <PageContainer className="py-6">
        <UserList userId={userId} kind="clubs" />
      </PageContainer>
    </>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { ClubRequests } from "~/features/clubs/components/people/ClubRequests";
import { isClubAdmin } from "~/features/clubs/logic/people";
import { getClub } from "~/features/clubs/server/getClubPage";
import { serverApi } from "~/lib/api";
import { requireSession } from "~/lib/auth/session";
import { clubPath } from "~/lib/links/urls";
import { id as idSchema } from "~/lib/validation/params";

export const metadata: Metadata = { robots: { index: false, follow: false } };

type Params = Promise<{ clubId: string }>;

/**
 * The club's join requests (iOS `ClubJoinRequestsView`). **Admins only**: anyone else gets this
 * segment's not-found, because iOS has no screen for them and a "you can't see this" page would tell
 * a stranger the club has requests at all.
 *
 * **iOS titles this screen "Event Join Requests"** on a club — the second copy-paste slip from the
 * event list; the web says Join Requests (SPEC D1).
 */
export default async function Page({ params }: { params: Params }) {
  const { clubId } = await params;
  if (!idSchema.safeParse(clubId).success) notFound();
  await requireSession(`${clubPath(clubId)}/requests`);

  const { user } = await serverApi();
  if (!user) notFound();
  const { club } = await getClub(clubId);
  if (!isClubAdmin(club.currentUserRole)) notFound();

  return (
    <>
      <TopBar title="Join Requests" back={`${clubPath(clubId)}/members`} />
      <PageContainer className="py-6">
        <ClubRequests clubId={clubId} />
      </PageContainer>
    </>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { BannedList } from "~/features/moderation/components/BannedList";
import { viewerManagesBans } from "~/features/moderation/server/bans";
import { serverApi } from "~/lib/api";
import { requireSession } from "~/lib/auth/session";
import { clubPath } from "~/lib/links/urls";
import { id as idSchema } from "~/lib/validation/params";

export const metadata: Metadata = { robots: { index: false, follow: false } };

type Params = Promise<{ clubId: string }>;

/**
 * The club's banned list (iOS `BannedUsersView`, reached from the members list). Admins only, with
 * the same not-found refusal the event's list uses.
 *
 * Nothing links here yet: ROADMAP 4.2 builds `/club/[id]/members` and adds the entry row, and the
 * club side has no Remove-and-Ban of its own until then either. The page, its routes and its gate
 * are whole, so 4.2 only has to point at them.
 */
export default async function Page({ params }: { params: Params }) {
  const { clubId } = await params;
  if (!idSchema.safeParse(clubId).success) notFound();
  await requireSession(`${clubPath(clubId)}/bans`);

  const { api, user } = await serverApi();
  if (!user) notFound();
  if (!(await viewerManagesBans(api, "club", clubId))) notFound();

  return (
    <>
      <TopBar title="Banned" back={clubPath(clubId)} />
      <PageContainer className="py-6">
        <BannedList scope="club" id={clubId} />
      </PageContainer>
    </>
  );
}

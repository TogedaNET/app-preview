import type { Metadata } from "next";
import { AppOnlyState } from "~/components/app-store/AppOnlyState";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { requireSession } from "~/lib/auth/session";
import { clubPath } from "~/lib/links/urls";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * The club's members (ticket 4.2 builds it, with the All / Mutual / No-Tier tabs, search and the
 * admin actions); the club page's Members section leads here with View All.
 *
 * 3.4 already built the banned list it reaches, at `/club/[clubId]/bans`.
 */
export default async function Page({ params }: { params: Promise<{ clubId: string }> }) {
  const { clubId } = await params;
  await requireSession(`${clubPath(clubId)}/members`);
  return (
    <>
      <TopBar title="Members" back={clubPath(clubId)} />
      <PageContainer>
        <AppOnlyState title="Club members are coming to the web" />
      </PageContainer>
    </>
  );
}

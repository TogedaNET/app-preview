import type { Metadata } from "next";
import { AppOnlyState } from "~/components/app-store/AppOnlyState";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { requireSession } from "~/lib/auth/session";
import { clubPath } from "~/lib/links/urls";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * All of the club's events (ticket 4.4 builds it, as a paged grid of `EventCard`s); the club page's
 * Events section leads here with View All.
 */
export default async function Page({ params }: { params: Promise<{ clubId: string }> }) {
  const { clubId } = await params;
  await requireSession(`${clubPath(clubId)}/events`);
  return (
    <>
      <TopBar title="Events" back={clubPath(clubId)} />
      <PageContainer>
        <AppOnlyState title="Club events are coming to the web" />
      </PageContainer>
    </>
  );
}

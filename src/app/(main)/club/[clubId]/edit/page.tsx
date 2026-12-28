import type { Metadata } from "next";
import { AppOnlyState } from "~/components/app-store/AppOnlyState";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { requireSession } from "~/lib/auth/session";
import { clubPath } from "~/lib/links/urls";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Editing a club (ticket 5.8 builds it); the owner's pencil in the club's top bar leads here. */
export default async function Page({ params }: { params: Promise<{ clubId: string }> }) {
  const { clubId } = await params;
  await requireSession(`${clubPath(clubId)}/edit`);
  return (
    <>
      <TopBar title="Edit Club" back={clubPath(clubId)} />
      <PageContainer>
        <AppOnlyState title="Editing clubs is coming to the web" />
      </PageContainer>
    </>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { ClubEventsList } from "~/features/clubs/components/ClubEventsList";
import { getClub } from "~/features/clubs/server/getClubPage";
import { requireSession } from "~/lib/auth/session";
import { clubPath } from "~/lib/links/urls";
import { id as idSchema } from "~/lib/validation/params";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * All of the club's events (iOS `AllClubEventsView`); the club page's Events section leads here with
 * View All, and the first 15 of these rows are the strip it leads from.
 *
 * Signed in only: the `(main)` layout swaps the navigation for a slim bar but turns nobody away, so
 * every page in it that isn't the event or club page itself says so (the rule 1.7 set and 1.10 found
 * the gap in). The club is read as the viewer before anything renders, so a club the backend will
 * not show them — or an id that is no club — is **not found** here exactly as it is on the club page,
 * rather than an Events page over a list that can only fail.
 */
export default async function Page({ params }: { params: Promise<{ clubId: string }> }) {
  const { clubId } = await params;
  if (!idSchema.safeParse(clubId).success) notFound();
  await requireSession(`${clubPath(clubId)}/events`);
  await getClub(clubId);

  return (
    <>
      <TopBar title="Events" back={clubPath(clubId)} />
      <PageContainer className="py-6">
        <ClubEventsList clubId={clubId} />
      </PageContainer>
    </>
  );
}

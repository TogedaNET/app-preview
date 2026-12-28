import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { ClubMembers } from "~/features/clubs/components/people/ClubMembers";
import { getClub } from "~/features/clubs/server/getClubPage";
import { clubPeopleContext } from "~/features/clubs/server/people";
import { serverApi } from "~/lib/api";
import { requireSession } from "~/lib/auth/session";
import { clubPath } from "~/lib/links/urls";
import { id as idSchema } from "~/lib/validation/params";

/** An admin's tool as much as a list: not a page anyone should find in a search. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

type Params = Promise<{ clubId: string }>;

/**
 * The club's members (iOS `ClubMembersListView`). Signed in only: the `(main)` layout swaps the
 * navigation for a slim bar but turns nobody away, so a page that shows a person their own view of a
 * club says so itself (the rule 1.7 set and 1.10 found the gap in).
 *
 * The club is read here, on the server, so the first paint already knows which tabs and which row
 * actions exist — the same way iOS arrives with the whole `ClubDto` in hand. 4.1's `getClub` is
 * `cache()`d and answers this segment's 404 for an unknown id.
 *
 * **iOS titles this screen "Participants"**, a copy-paste slip from the event list; the web says
 * Members, which is also what the club page's View All promises (SPEC D1).
 */
export default async function Page({ params }: { params: Params }) {
  const { clubId } = await params;
  if (!idSchema.safeParse(clubId).success) notFound();
  await requireSession(`${clubPath(clubId)}/members`);

  const { user } = await serverApi();
  if (!user) notFound();
  const { club } = await getClub(clubId);
  const { context, tiers } = clubPeopleContext(club, user.username);

  return (
    <>
      <TopBar title="Members" back={clubPath(clubId)} />
      <PageContainer className="py-6">
        <ClubMembers context={context} tiers={tiers} />
      </PageContainer>
    </>
  );
}

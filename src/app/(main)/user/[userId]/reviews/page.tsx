import type { Metadata } from "next";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { Reputation } from "~/features/reviews/components/Reputation";
import { requireSession } from "~/lib/auth/session";
import { userPath } from "~/lib/links/urls";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * Somebody's reputation (ticket 3.6, iOS `ReviewProfileView`, whose title is "Reputation"): the
 * no-shows of the last 15 days, their likes and ratings, and the comments behind them. Both the
 * Likes stat on a profile and its no-shows line lead here (`ProfileView.swift:95-122`).
 *
 * The owner's privacy is enforced by the routes behind the lists, not here: this page is the same
 * for everyone, and what comes back is not.
 */
export default async function Page({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  await requireSession(`${userPath(userId)}/reviews`);

  return (
    <>
      <TopBar title="Reputation" back={userPath(userId)} />
      <PageContainer className="py-6">
        <Reputation userId={userId} />
      </PageContainer>
    </>
  );
}

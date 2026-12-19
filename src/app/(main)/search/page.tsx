import type { Metadata } from "next";
import { SearchScreen } from "~/features/search/components/SearchScreen";
import { getSession, requireSession } from "~/lib/auth/session";

/** Nothing to index: it needs an account, and every result has a page of its own. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * Search (ticket 2.6, iOS `Core/Search/`).
 *
 * It needs an account, so a signed-out visitor is sent to sign in and back: the shell only swaps
 * the navigation for a slim bar, so the page turns them away itself (ticket 1.7's rule,
 * QA-FINDINGS 17.1).
 */
export default async function Page() {
  await requireSession("/search");
  const session = await getSession();

  // requireSession has already redirected when there is none; this keeps the type honest.
  return <SearchScreen viewerId={session?.user.username ?? ""} />;
}

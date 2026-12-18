import { AppOnlyState } from "~/components/app-store/AppOnlyState";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { requireSession } from "~/lib/auth/session";

/**
 * Chats (ticket 7.2 builds it).
 *
 * It needs an account, so a signed-out visitor is sent to sign in and back: the shell only swaps
 * the navigation for a slim bar, so the page turns them away itself (ticket 1.7's rule,
 * QA-FINDINGS 17.1).
 */
export default async function Page() {
  await requireSession("/messages");

  return (
    <>
      <TopBar title="Chats" />
      <PageContainer>
        <AppOnlyState title="Chats are coming to the web" />
      </PageContainer>
    </>
  );
}

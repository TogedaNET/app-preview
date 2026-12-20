import { AppOnlyState } from "~/components/app-store/AppOnlyState";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { requireSession } from "~/lib/auth/session";

/**
 * Notifications (ticket 6.2 builds it).
 *
 * Guarded while it is still a stub, so 6.2 builds on a page that already turns a signed-out
 * visitor away: the shell only swaps the navigation for a slim bar, so each page says so itself
 * (ticket 1.7's rule, QA-FINDINGS 17.1 and 22.3). Notifications are per person, so there is
 * nothing here for a visitor either way.
 */
export default async function Page() {
  await requireSession("/notifications");
  return (
    <>
      <TopBar title="Notifications" back="/" />
      <PageContainer>
        <AppOnlyState title="Notifications are coming to the web" />
      </PageContainer>
    </>
  );
}

import { AppOnlyState } from "~/components/app-store/AppOnlyState";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { requireSettingsSession } from "~/features/settings/server/me";

/** iOS `SelectionPath.myMemberships`. Ticket 4.3 builds it from `getMySubscriptions`. */
export default async function Page() {
  await requireSettingsSession("/settings/memberships");

  return (
    <>
      <TopBar title="My Memberships" back="/settings" />
      <PageContainer className="pt-6">
        <AppOnlyState title="My Memberships is coming to the web" />
      </PageContainer>
    </>
  );
}

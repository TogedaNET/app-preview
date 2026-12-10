import { AppOnlyState } from "~/components/app-store/AppOnlyState";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { requireSettingsSession } from "~/features/settings/server/me";

/** iOS `SelectionPath.paymentPage`. Ticket 5.1 builds the wallet; until then it's in the app. */
export default async function Page() {
  await requireSettingsSession("/settings/wallet");

  return (
    <>
      <TopBar title="Wallet" back="/settings" />
      <PageContainer className="pt-6">
        <AppOnlyState title="Your wallet is coming to the web" />
      </PageContainer>
    </>
  );
}

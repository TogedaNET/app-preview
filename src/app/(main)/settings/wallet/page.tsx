import { AppOnlyState } from "~/components/app-store/AppOnlyState";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { requireSession } from "~/lib/auth/session";

/** Your wallet (ticket 5.1 builds it); the profile's Wallet button leads here. */
export default async function Page() {
  await requireSession("/settings/wallet");
  return (
    <>
      <TopBar title="Wallet" back="/profile" />
      <PageContainer>
        <AppOnlyState title="Your wallet is coming to the web" />
      </PageContainer>
    </>
  );
}

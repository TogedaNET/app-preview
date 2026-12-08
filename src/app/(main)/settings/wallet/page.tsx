import { AppOnlyState } from "~/components/app-store/AppOnlyState";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";

/** Your wallet (ticket 5.1 builds it); the profile's Wallet button leads here. */
export default function Page() {
  return (
    <>
      <TopBar title="Wallet" back="/profile" />
      <PageContainer>
        <AppOnlyState title="Your wallet is coming to the web" />
      </PageContainer>
    </>
  );
}

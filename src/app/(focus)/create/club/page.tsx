import { AppOnlyState } from "~/components/app-store/AppOnlyState";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";

/** Create Club (ticket 5.6 builds it). */
export default function Page() {
  return (
    <>
      <TopBar title="Create Club" close="/" />
      <PageContainer>
        <AppOnlyState title="Creating clubs is coming to the web" />
      </PageContainer>
    </>
  );
}

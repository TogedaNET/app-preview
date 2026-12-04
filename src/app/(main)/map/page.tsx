import { AppOnlyState } from "~/components/app-store/AppOnlyState";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";

/** Map (ticket 2.7 builds it). */
export default function Page() {
  return (
    <>
      <TopBar title="Map" />
      <PageContainer>
        <AppOnlyState title="The map is coming to the web" />
      </PageContainer>
    </>
  );
}

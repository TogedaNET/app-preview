import { AppOnlyState } from "~/components/app-store/AppOnlyState";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";

/** Search (ticket 2.6 builds it). */
export default function Page() {
  return (
    <>
      <TopBar title="Search" />
      <PageContainer>
        <AppOnlyState title="Search is coming to the web" />
      </PageContainer>
    </>
  );
}

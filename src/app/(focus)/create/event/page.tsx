import { AppOnlyState } from "~/components/app-store/AppOnlyState";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";

/** Create Event (ticket 5.4 builds it). */
export default function Page() {
  return (
    <>
      <TopBar title="Create Event" close="/" />
      <PageContainer>
        <AppOnlyState title="Creating events is coming to the web" />
      </PageContainer>
    </>
  );
}

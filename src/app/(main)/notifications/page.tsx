import { AppOnlyState } from "~/components/app-store/AppOnlyState";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";

/** Notifications (ticket 6.2 builds it). */
export default function Page() {
  return (
    <>
      <TopBar title="Notifications" back="/" />
      <PageContainer>
        <AppOnlyState title="Notifications are coming to the web" />
      </PageContainer>
    </>
  );
}

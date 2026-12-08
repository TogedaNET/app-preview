import { AppOnlyState } from "~/components/app-store/AppOnlyState";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";

/** A person's events (ticket 1.9 builds it); the profile's Events stat and strip lead here. */
export default function Page() {
  return (
    <>
      <TopBar title="Events" back="/profile" />
      <PageContainer>
        <AppOnlyState title="This list is coming to the web" />
      </PageContainer>
    </>
  );
}

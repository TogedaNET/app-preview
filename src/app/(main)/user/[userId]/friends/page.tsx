import { AppOnlyState } from "~/components/app-store/AppOnlyState";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";

/** A person's friends (ticket 6.1 builds it); the profile's Friends stat leads here. */
export default function Page() {
  return (
    <>
      <TopBar title="Friends" back="/profile" />
      <PageContainer>
        <AppOnlyState title="Friends are coming to the web" />
      </PageContainer>
    </>
  );
}

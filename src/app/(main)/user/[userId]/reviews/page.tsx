import { AppOnlyState } from "~/components/app-store/AppOnlyState";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";

/** A person's reviews (ticket 3.6 builds it); the profile's Likes stat leads here. */
export default function Page() {
  return (
    <>
      <TopBar title="Reviews" back="/profile" />
      <PageContainer>
        <AppOnlyState title="Reviews are coming to the web" />
      </PageContainer>
    </>
  );
}

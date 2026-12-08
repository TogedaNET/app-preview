import { AppOnlyState } from "~/components/app-store/AppOnlyState";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";

/** Edit profile (ticket 1.8 builds it); the profile's Edit button leads here. */
export default function Page() {
  return (
    <>
      <TopBar title="Edit Profile" back="/profile" />
      <PageContainer>
        <AppOnlyState title="Editing your profile is coming to the web" />
      </PageContainer>
    </>
  );
}

import { AppOnlyState } from "~/components/app-store/AppOnlyState";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar, TopBarLink } from "~/components/layout/TopBar";

/** Your profile (ticket 1.7 builds it). Its top bar leads to Settings, as iOS's gear menu does. */
export default function Page() {
  return (
    <>
      <TopBar title="Profile" actions={<TopBarLink href="/settings" label="Settings" icon="cog-6-tooth" />} />
      <PageContainer>
        <AppOnlyState title="Your profile is coming to the web" />
      </PageContainer>
    </>
  );
}

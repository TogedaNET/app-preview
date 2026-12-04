import { AppOnlyState } from "~/components/app-store/AppOnlyState";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { LogOutButton } from "~/features/settings/components/LogOutButton";

/** Settings (ticket 1.10 builds the menu). Log out works already. */
export default function Page() {
  return (
    <>
      <TopBar title="Settings" back="/profile" />
      <PageContainer className="pt-6">
        <LogOutButton />
        <AppOnlyState title="More settings are coming to the web" />
      </PageContainer>
    </>
  );
}

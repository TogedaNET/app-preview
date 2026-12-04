import { AppOnlyState } from "~/components/app-store/AppOnlyState";
import { HomeTopBar } from "~/components/layout/HomeTopBar";
import { PageContainer } from "~/components/layout/PageContainer";
import { WelcomePage } from "~/features/auth/components/WelcomePage";
import { getSession } from "~/lib/auth/session";

/** `/`: Home for a signed-in person (the feed comes with 2.1), the welcome page for everyone else. */
export default async function HomePage() {
  if (!(await getSession())) return <WelcomePage />;
  return (
    <>
      <HomeTopBar />
      <PageContainer>
        <AppOnlyState title="Your feed is coming to the web" />
      </PageContainer>
    </>
  );
}

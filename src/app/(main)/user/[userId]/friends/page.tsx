import { AppOnlyState } from "~/components/app-store/AppOnlyState";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { requireSession } from "~/lib/auth/session";
import { userPath } from "~/lib/links/urls";

/** A person's friends (ticket 6.1 builds it); the profile's Friends stat leads here. */
export default async function Page({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  await requireSession(`${userPath(userId)}/friends`);
  return (
    <>
      <TopBar title="Friends" back={userPath(userId)} />
      <PageContainer>
        <AppOnlyState title="Friends are coming to the web" />
      </PageContainer>
    </>
  );
}

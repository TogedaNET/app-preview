import { AppOnlyState } from "~/components/app-store/AppOnlyState";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { requireSession } from "~/lib/auth/session";
import { userPath } from "~/lib/links/urls";

/** A person's clubs (ticket 1.9 builds it); the profile's Clubs strip leads here. */
export default async function Page({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  await requireSession(`${userPath(userId)}/clubs`);
  return (
    <>
      <TopBar title="Clubs" back="/profile" />
      <PageContainer>
        <AppOnlyState title="This list is coming to the web" />
      </PageContainer>
    </>
  );
}

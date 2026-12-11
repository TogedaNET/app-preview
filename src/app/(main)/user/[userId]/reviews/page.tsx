import { AppOnlyState } from "~/components/app-store/AppOnlyState";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { requireSession } from "~/lib/auth/session";
import { userPath } from "~/lib/links/urls";

/** A person's reviews (ticket 3.6 builds it); the profile's Likes stat leads here. */
export default async function Page({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  await requireSession(`${userPath(userId)}/reviews`);
  return (
    <>
      <TopBar title="Reviews" back={userPath(userId)} />
      <PageContainer>
        <AppOnlyState title="Reviews are coming to the web" />
      </PageContainer>
    </>
  );
}

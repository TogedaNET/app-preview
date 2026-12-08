import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { MyProfile } from "~/features/profile/components/MyProfile";
import { ProfileMenu } from "~/features/profile/components/ProfileMenu";
import { getSession } from "~/lib/auth/session";
import { loginPath } from "~/lib/links/returnTo";

/** Your own profile is nobody else's business: never indexed, never followed. */
export const metadata: Metadata = {
  title: "Profile",
  robots: { index: false, follow: false },
};

/**
 * Your profile (iOS `ProfileView`). The whole page needs an account, so a signed-out visitor is
 * sent to sign in and back; the person's own name is the page's heading, as it is on iOS, so the
 * top bar's "Profile" is not the h1.
 */
export default async function Page() {
  if ((await getSession()) === null) redirect(loginPath("/profile"));
  return (
    <>
      <TopBar title="Profile" titleAs="p" actions={<ProfileMenu />} />
      <PageContainer className="py-4">
        <MyProfile />
      </PageContainer>
    </>
  );
}

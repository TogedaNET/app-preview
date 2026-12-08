import type { Metadata } from "next";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { requireSettingsSession } from "~/features/settings/server/me";
import { ChangePasswordForm } from "~/features/settings/components/ChangePasswordForm";

/** Nothing here should be indexed, as with every signed-in page that holds a credential form. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * Change Password (iOS `ChangePasswordView.swift`). iOS reaches it from inside Edit Profile; the row
 * is on the settings menu here so the page is reachable before ticket 1.8 builds Edit Profile, which
 * will link this same route.
 */
export default async function Page() {
  await requireSettingsSession("/settings/password");

  return (
    <>
      <TopBar title="Change Password" back="/settings" titleAs="p" />
      <PageContainer className="max-w-md py-6">
        <ChangePasswordForm />
      </PageContainer>
    </>
  );
}

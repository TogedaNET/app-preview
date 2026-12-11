import type { Metadata } from "next";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { PrivacyForm } from "~/features/settings/components/PrivacyForm";
import { getSettingsUser, requireSettingsSession } from "~/features/settings/server/me";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * User Privacy (iOS `UserPrivacyView.swift`). The current values are read on the server, so the
 * radios are right at first paint rather than flickering from a default.
 */
export default async function Page() {
  // Every sibling settings page gates here, and this one didn't: a signed-out visitor got the whole
  // screen, radios and Save included (QA-FINDINGS 12.1). The `(main)` layout turns nobody away by
  // design, so this is the only gate there is.
  await requireSettingsSession("/settings/privacy");

  const me = await getSettingsUser();
  return (
    <>
      <TopBar title="User Privacy" back="/settings" />
      <PageContainer className="py-6">
        <PrivacyForm saved={me?.privacy ?? { events: "everyone", clubs: "everyone" }} />
      </PageContainer>
    </>
  );
}

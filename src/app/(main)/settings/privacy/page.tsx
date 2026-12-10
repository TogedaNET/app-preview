import type { Metadata } from "next";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { PrivacyForm } from "~/features/settings/components/PrivacyForm";
import { getSettingsUser } from "~/features/settings/server/me";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * User Privacy (iOS `UserPrivacyView.swift`). The current values are read on the server, so the
 * radios are right at first paint rather than flickering from a default.
 */
export default async function Page() {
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

import type { Metadata } from "next";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { requireSettingsSession } from "~/features/settings/server/me";
import { BlockedUsersList } from "~/features/settings/components/BlockedUsersList";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Blocked Users (iOS `BlockedUsersView.swift`). */
export default async function Page() {
  await requireSettingsSession("/settings/blocked");

  return (
    <>
      <TopBar title="Blocked Users" back="/settings" />
      <PageContainer className="py-6">
        <BlockedUsersList />
      </PageContainer>
    </>
  );
}

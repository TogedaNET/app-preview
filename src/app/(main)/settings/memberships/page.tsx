import type { Metadata } from "next";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { MembershipsList } from "~/features/club-membership/components/MembershipsList";
import { requireSettingsSession } from "~/features/settings/server/me";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** My Memberships (iOS `MyMembershipsView.swift`, `SelectionPath.myMemberships`). */
export default async function Page() {
  await requireSettingsSession("/settings/memberships");

  return (
    <>
      <TopBar title="My Memberships" back="/settings" />
      <PageContainer className="py-6">
        <MembershipsList />
      </PageContainer>
    </>
  );
}

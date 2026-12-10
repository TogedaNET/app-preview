import type { Metadata } from "next";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { requireSettingsSession } from "~/features/settings/server/me";
import { SavedEventsGrid } from "~/features/settings/components/SavedEventsGrid";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Saved Events (iOS `BookmarkedEventsView.swift`). A grid, so the wide column. */
export default async function Page() {
  await requireSettingsSession("/settings/saved");

  return (
    <>
      <TopBar title="Saved Events" back="/settings" />
      <PageContainer width="wide" className="space-y-4 py-6">
        <SavedEventsGrid />
      </PageContainer>
    </>
  );
}

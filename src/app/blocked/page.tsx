import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { BlockedScreen } from "~/features/account-block/components/BlockedScreen";
import { readBlockCase } from "~/lib/auth/block-case";

/**
 * Where a blocked person lands (ticket 1.6). A top-level route on purpose: no app shell, no
 * navigation, no "Get the app" banner — they are signed out and there is nowhere for them to go.
 *
 * The case comes from the httpOnly cookie, so the case number and email are on screen at first
 * paint and the id never travels in a URL. No cookie means nobody is blocked in this browser.
 */
export const metadata: Metadata = {
  title: "Access restricted",
  robots: { index: false, follow: false },
};

export default async function BlockedPage() {
  const stored = readBlockCase(await cookies());
  if (!stored?.caseId) redirect("/");

  return (
    <div className="min-h-dvh bg-canvas">
      <BlockedScreen caseId={stored.caseId} email={stored.email} />
    </div>
  );
}

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { DeleteAccountForm } from "~/features/settings/components/DeleteAccountForm";
import { getSettingsUser, requireSettingsSession } from "~/features/settings/server/me";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * Deleting the account. iOS presents this as a `fullScreenCover` with an X
 * (`UserSettingsView.swift:156`), which is what the `(focus)` group is: a full-screen task with no
 * navigation around it.
 *
 * The first name comes from the server, because the phrase someone has to type is built from it and
 * the form cannot be drawn without it. A visitor the read cannot identify goes back to Settings
 * rather than being shown a form whose confirmation could never match.
 */
export default async function Page() {
  // Gate first, so a signed-out visitor goes straight to sign-in and comes back *here*. Without
  // this the null below sent them to /settings, which gated them in turn and threw the page they
  // asked for away (QA-FINDINGS 12.2).
  await requireSettingsSession("/settings/delete-account");

  const me = await getSettingsUser();
  // Signed in, but their profile can't be read: the typed phrase is built from their first name, so
  // there is no form to draw. Settings is the right place for them, and there is no path to keep.
  if (!me) redirect("/settings");

  return (
    <>
      <TopBar title="Delete Account" close="/settings" titleAs="p" />
      <PageContainer className="max-w-md py-8">
        <DeleteAccountForm firstName={me.firstName} />
      </PageContainer>
    </>
  );
}

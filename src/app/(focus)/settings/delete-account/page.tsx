import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { DeleteAccountForm } from "~/features/settings/components/DeleteAccountForm";
import { getSettingsUser } from "~/features/settings/server/me";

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
  const me = await getSettingsUser();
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

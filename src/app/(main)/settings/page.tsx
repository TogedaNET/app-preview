import Image from "next/image";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { requireSettingsSession } from "~/features/settings/server/me";
import { LogOutButton } from "~/features/settings/components/LogOutButton";
import { SettingsExternalRow, SettingsGroup, SettingsLinkRow } from "~/features/settings/components/SettingsRow";
import { APP_VERSION } from "~/lib/config/version";
import {
  APP_FEEDBACK_SUBJECT,
  INSTAGRAM,
  PRIVACY_POLICY,
  SUPPORT_EMAIL,
  TERMS_OF_USE,
  WEBSITE,
} from "~/lib/links/legal";

/**
 * Settings (iOS `UserSettingsView.swift:28-156`): iOS's five sections, in iOS's order, with its row
 * labels verbatim.
 *
 * **No Admin section.** iOS has Appeals and Blocked From App behind `userRole == .ADMINISTRATOR`
 * (`:52-61`). Togeda staff tools are not on the web (CLAUDE.md), so they are not built, not routed
 * and not mentioned.
 *
 * Edit Profile points at `/profile/edit`, which ticket 1.8 builds; until then it lands on the
 * shell's own 404. Wallet and My Memberships are "coming to the web" pages until 5.1 and 4.3.
 */
export default async function Page() {
  await requireSettingsSession("/settings");

  // iOS opens a mail composer and, with no mail account, shows an alert naming this address. The
  // browser gives no such signal, so these are plain mailto: links and the alert has no counterpart.
  const feedback = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(APP_FEEDBACK_SUBJECT)}`;

  return (
    <>
      <TopBar title="Settings" back="/profile" />
      <PageContainer className="space-y-6 py-6">
        <SettingsGroup title="Profile">
          <SettingsLinkRow href="/profile/edit" icon="user" label="Edit Profile" />
          <SettingsLinkRow href="/settings/password" icon="lock-closed" label="Change Password" />
          <SettingsLinkRow href="/settings/saved" icon="bookmark" label="Saved Events" />
          <SettingsLinkRow href="/settings/wallet" icon="credit-card" label="Wallet" />
          <SettingsLinkRow href="/settings/memberships" icon="star" label="My Memberships" />
          <SettingsLinkRow href="/settings/privacy" icon="eye" label="User Privacy" />
          <SettingsLinkRow href="/settings/blocked" icon="no-symbol" label="Blocked Users" />
        </SettingsGroup>

        <SettingsGroup title="Togeda">
          <SettingsExternalRow href={WEBSITE} icon="globe-alt" label="Website" />
          <SettingsExternalRow href={INSTAGRAM} icon="camera" label="Instagram" />
          <SettingsExternalRow href={`mailto:${SUPPORT_EMAIL}`} icon="envelope" label="Contact us" newTab={false} />
          <SettingsExternalRow href={feedback} icon="chat-bubble-left-right" label="App Feedback" newTab={false} />
        </SettingsGroup>

        <SettingsGroup title="About">
          <SettingsExternalRow href={PRIVACY_POLICY} icon="document-text" label="Privacy Policy" />
          <SettingsExternalRow href={TERMS_OF_USE} icon="document-text" label="Terms of Use" />
        </SettingsGroup>

        <SettingsGroup title="More">
          <LogOutButton />
          <SettingsLinkRow href="/settings/delete-account" icon="trash" label="Delete Account" tone="danger" />
        </SettingsGroup>

        <div className="flex flex-col items-center gap-3 pb-4 pt-2">
          <Image src="/togeda-logo.png" alt="" width={60} height={60} className="h-15 w-15 rounded-2xl" />
          {/* iOS prints `Version <short> (<build>)`; the web has no build number and one environment. */}
          <p className="text-xs text-fg-muted">Version {APP_VERSION}</p>
        </div>
      </PageContainer>
    </>
  );
}

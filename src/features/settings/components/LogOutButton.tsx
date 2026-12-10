"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "~/components/ui/Icon";
import { Spinner } from "~/components/ui/Spinner";
import { useSession } from "~/lib/session/SessionProvider";
import { SettingsButtonRow } from "./SettingsRow";

/**
 * Settings' "Log out" row (UserSettingsView.swift:124-129): no confirmation, then the welcome page,
 * as iOS goes back to its intro. Nothing for a signed-out visitor.
 *
 * Ticket 1.10 moved it into the menu's "More" group, so it is a `SettingsButtonRow` like the row
 * beside it; the behaviour is untouched.
 */
export function LogOutButton() {
  const { status, signOut } = useSession();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  if (status !== "signedIn" && !busy) return null;

  async function logOut() {
    setBusy(true);
    await signOut();
    router.replace("/");
  }

  return (
    <SettingsButtonRow
      icon="leave"
      label="Log out"
      busy={busy}
      onClick={() => void logOut()}
      chip={busy ? <Spinner /> : <Icon name="leave" className="h-4 w-4" />}
    />
  );
}

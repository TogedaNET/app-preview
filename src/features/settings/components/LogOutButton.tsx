"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "~/components/ui/Icon";
import { Spinner } from "~/components/ui/Spinner";
import { useSession } from "~/lib/session/SessionProvider";

/**
 * Settings' "Log out" row (UserSettingsView.swift:124-129): no confirmation, then the welcome page,
 * as iOS goes back to its intro. Nothing for a signed-out visitor.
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
    <button
      type="button"
      onClick={() => void logOut()}
      disabled={busy}
      aria-busy={busy || undefined}
      className="flex w-full items-center gap-3 rounded-2xl border border-hairline bg-glass px-4 py-3.5 text-left text-sm font-semibold text-fg transition-colors hover:bg-fill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-60"
    >
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-fill text-fg-muted">
        {busy ? <Spinner /> : <Icon name="leave" className="h-4 w-4" />}
      </span>
      Log out
    </button>
  );
}

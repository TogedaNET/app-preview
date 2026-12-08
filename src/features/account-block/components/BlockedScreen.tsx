"use client";

import { useState } from "react";
import { Button } from "~/components/ui/Button";
import { refreshButtonLabel } from "../logic/countdown";
import { useBlockCase } from "../hooks/useBlockCase";
import { AppealCard } from "./AppealCard";
import { BlockedInfoCard } from "./BlockedInfoCard";

/**
 * The web's `BlockedDeviceView` (ticket 1.6): what a person sees once their account has been
 * blocked. They are already signed out by the time they get here, and the only way off the page is
 * the backend reporting the case active again.
 *
 * iOS puts this in a non-dismissible full-screen cover; the web makes it a route, so it survives a
 * reload, can be quoted in a support email, and doesn't fight the back button.
 */
export function BlockedScreen({ caseId, email }: { caseId: string; email?: string }) {
  const state = useBlockCase();
  const [appealOpen, setAppealOpen] = useState(false);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-6 px-6 pt-[max(2.5rem,env(safe-area-inset-top))] pb-[max(2.5rem,env(safe-area-inset-bottom))] text-fg">
      <div className="flex flex-col items-center gap-4 text-center">
        {/* Content, not an icon, so it doesn't go through `Icon`; hidden from screen readers
            because the heading right below says the same thing. */}
        <span aria-hidden className="text-7xl leading-none">
          🚫
        </span>
        <h1 className="text-2xl font-bold tracking-tight">Access restricted</h1>
        {/* iOS says "This device"; the web's block is on the account, and no browser can be
            device-blocked (backend ticket B6), so telling someone to try another computer would be
            wrong. The rest is iOS's wording. */}
        <p className="text-sm text-fg-muted">
          Your account can&apos;t use Togeda right now. If you think this is a mistake, send us an appeal and quote
          your case number.
        </p>
      </div>

      <BlockedInfoCard caseId={caseId} email={email} blockCase={state.blockCase} loading={state.loading} />

      {appealOpen ? (
        <AppealCard state={state} />
      ) : (
        <Button size="lg" fullWidth onClick={() => setAppealOpen(true)}>
          Appeal
        </Button>
      )}

      <div className="flex flex-col items-center gap-2">
        <Button
          variant="secondary"
          size="lg"
          fullWidth
          disabled={state.secondsUntilRefresh > 0}
          onClick={state.refresh}
        >
          {refreshButtonLabel(state.secondsUntilRefresh)}
        </Button>
        {state.fetchFailed && (
          <p role="status" className="text-xs text-fg-muted">
            Couldn&apos;t refresh. Check your connection and try again.
          </p>
        )}
      </div>
    </main>
  );
}

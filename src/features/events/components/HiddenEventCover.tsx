"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { GoBackButton } from "~/components/states/GoBackButton";
import { StateScreen } from "~/components/states/StateScreen";
import { Button } from "~/components/ui/Button";
import { Toast } from "~/components/ui/Toast";
import { eventsApi } from "~/lib/app-api/events";
import { failureMessage } from "~/lib/app-api/errors";

/**
 * Over the page once it's hidden: it won't come back in the feed, and Undo puts it back
 * (iOS `HiddenPageView`). The page underneath stays as it was, as on iOS — only the cover changes.
 */
export function HiddenEventCover({ eventId, onRevealed }: { eventId: string; onRevealed: () => void }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  // Through the body, like every other cover: the top bar it is rendered from has a backdrop
  // filter, which would make `fixed` mean "the top bar" and leave the page uncovered.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  async function undo() {
    setBusy(true);
    const answer = await eventsApi.hideEvent(eventId, false);
    setBusy(false);
    // The cover comes down only on a true answer, for the same reason it went up on one.
    if (answer.ok && answer.data.success) onRevealed();
    else
      setFailed(
        answer.ok ? "Couldn't bring the event back." : failureMessage(answer, "Couldn't bring the event back."),
      );
  }

  if (!mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-60 overflow-y-auto bg-canvas">
      <StateScreen
        icon="eye-slash"
        title="Hidden Event!"
        titleAs="h2"
        message="This event won’t appear to you in the feed again. Changed your mind? Select the undo button below."
        action={
          <div className="flex flex-col gap-2.5">
            <Button variant="primary" size="lg" fullWidth loading={busy} loadingLabel="Undo" onClick={undo}>
              Undo
            </Button>
            <GoBackButton />
          </div>
        }
      />
      <div aria-live="polite">
        {failed && <Toast message={failed} tone="error" onDone={() => setFailed(null)} />}
      </div>
    </div>,
    document.body,
  );
}

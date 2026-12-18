"use client";

import { useState } from "react";
import { Button } from "~/components/ui/Button";
import { ConfirmDialog } from "~/components/ui/ConfirmDialog";
import { NO_SHOW_DIALOG, type NoShowState } from "../../logic/no-show";

/**
 * Apply No-Show (`UsersListView.swift:107-161, 391-421, 505-520`): the host's one sweep after the
 * event ends, which marks everyone still unmarked as a no-show.
 *
 * While it cannot be used it stays visible and explains itself when pressed — iOS shows a hint
 * overlay for 2 s, the web a toast — because a button that silently does nothing tells a host
 * nothing about when it will work. `softDisabled` is what keeps it pressable (ticket 1.1).
 *
 * Whether it is there at all is `noShowState`, which the screen decides, because the row it sits in
 * is drawn only when something is in it.
 */
export function ApplyNoShowButton({
  state,
  busy,
  onApply,
  onHint,
}: {
  state: NoShowState;
  busy: boolean;
  onApply: () => void;
  onHint: (message: string) => void;
}) {
  const [asking, setAsking] = useState(false);
  if (!state.visible) return null;

  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        softDisabled={!state.enabled}
        loading={busy}
        loadingLabel="Applying…"
        onClick={() => (state.hint ? onHint(state.hint) : setAsking(true))}
      >
        Apply No-Show
      </Button>

      {asking && (
        <ConfirmDialog
          title={NO_SHOW_DIALOG.title}
          message={NO_SHOW_DIALOG.message}
          confirmLabel={NO_SHOW_DIALOG.confirm}
          cancelLabel={NO_SHOW_DIALOG.cancel}
          onConfirm={() => {
            setAsking(false);
            onApply();
          }}
          onCancel={() => setAsking(false)}
        />
      )}
    </>
  );
}

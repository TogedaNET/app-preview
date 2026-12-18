"use client";

import { ConfirmDialog } from "~/components/ui/ConfirmDialog";
import type { ParticipantRow } from "~/lib/app-api/types/events";

/**
 * Remove or Kick & Refund (`UsersListView.swift:467-501`), both of which ask the same question
 * twice: with a ban, or without. iOS uses a confirmation dialog for the removal and an alert for the
 * refund; one dialog with two confirm buttons says the same thing on the web.
 */
export function RemoveDialog({
  row,
  paid,
  onConfirm,
  onCancel,
}: {
  row: ParticipantRow;
  /** A paid event refunds; a free one removes (rules 13-14). */
  paid: boolean;
  onConfirm: (ban: boolean) => void;
  onCancel: () => void;
}) {
  const name = `${row.firstName} ${row.lastName}`.trim();
  return (
    <ConfirmDialog
      title={paid ? "Refund Participant" : `Remove ${name}?`}
      message={
        paid
          ? `Are you sure you want to refund ${name}? The participant will also be removed from the event. Please note that the platform fee is not included in this refund. Banned people can't join again until you unban them.`
          : "Banned people can't join again until you unban them."
      }
      destructive
      confirmLabel={paid ? "Refund and Ban" : "Remove and Ban"}
      secondLabel={paid ? "Refund Only" : "Remove Only"}
      cancelLabel="Cancel"
      onConfirm={() => onConfirm(true)}
      onSecond={() => onConfirm(false)}
      onCancel={onCancel}
    />
  );
}

"use client";

import { ConfirmDialog } from "~/components/ui/ConfirmDialog";
import type { ClubMemberRow } from "~/lib/app-api/types/clubs";
import { removeMessage } from "../../logic/people";

/**
 * Remove or Remove and Ban (`ClubMembersListView.swift:258-276`): one dialog with two ways to say
 * yes, as iOS's confirmation dialog has.
 *
 * The message carries the auto-refund sentence only for a member on a paid tier — iOS's own rule,
 * because that is the only case where there is a payment to give back.
 */
export function RemoveMemberDialog({
  row,
  paid,
  onConfirm,
  onCancel,
}: {
  row: ClubMemberRow;
  /** The member is on a tier that costs money (`:526-533`). */
  paid: boolean;
  onConfirm: (ban: boolean) => void;
  onCancel: () => void;
}) {
  const name = `${row.firstName} ${row.lastName}`.trim();
  return (
    <ConfirmDialog
      title={`Remove ${name}?`}
      message={removeMessage(paid)}
      destructive
      confirmLabel="Remove and Ban"
      secondLabel="Remove Only"
      cancelLabel="Cancel"
      onConfirm={() => onConfirm(true)}
      onSecond={() => onConfirm(false)}
      onCancel={onCancel}
    />
  );
}

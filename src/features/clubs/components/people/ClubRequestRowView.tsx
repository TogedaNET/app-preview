"use client";

import { RequestRow } from "~/components/lists/RequestRow";
import { TierCapsule } from "~/features/club-membership/components/TierCapsule";
import { daysLeftLabel } from "~/features/events/logic/join-request";
import type { ClubRequestRow } from "~/lib/app-api/types/clubs";
import type { RequestBusy } from "../../hooks/useClubRequestActions";

/**
 * One club join request: `RequestRow` with the tier capsule in its `meta` slot, which is what iOS's
 * shared `UserRequestComponent` does with its `tier` argument
 * (`UserRequestComponent.swift:86-88`).
 */
export function ClubRequestRowView({
  row,
  busy,
  onDecide,
}: {
  row: ClubRequestRow;
  busy: RequestBusy;
  onDecide: (action: "ACCEPT" | "DENY") => void;
}) {
  return (
    <RequestRow
      person={row}
      expiry={row.expiration === undefined ? null : daysLeftLabel(row.expiration, Date.now())}
      busy={busy?.id === row.id ? busy.action : null}
      onDecide={onDecide}
      meta={row.tier && <TierCapsule tier={row.tier} />}
    />
  );
}

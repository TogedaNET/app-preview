"use client";

import { PersonRow } from "~/components/lists/PersonRow";
import { TierCapsule } from "~/features/club-membership/components/TierCapsule";
import type { ClubTier } from "~/lib/api/types";
import type { ClubMemberRow } from "~/lib/app-api/types/clubs";
import { userPath } from "~/lib/links/urls";
import { type ClubMemberAction, type MemberActionContext, memberTier } from "../../logic/people";
import { ClubMemberMenu } from "./ClubMemberMenu";

/** Not a real tier: what an admin's row says, in iOS's orange (`ClubMembersListView.swift:400`). */
const ADMIN_BADGE = { name: "Admin", colour: "#FF9500" } as const;

/**
 * One club member: their identity, the badge their role or tier earns, and the ⋯ menu.
 *
 * iOS shows **one** badge — Admin, or the tier of a member in a club that has tiers
 * (`:399-415`). A tier the club no longer lists keeps its name and loses its colour, as iOS's
 * `club.tiers?.first(where:)` falls through to grey.
 */
export function ClubMemberRowView({
  row,
  context,
  tiers,
  busyLabel,
  onAction,
}: {
  row: ClubMemberRow;
  context: MemberActionContext;
  /** The club's own tiers, for the badge's colour. */
  tiers: readonly ClubTier[];
  /** "Removing…" / "Refunding…" / "Saving…" while this row's action runs. */
  busyLabel?: string | null;
  onAction: (action: ClubMemberAction) => void;
}) {
  const name = `${row.firstName} ${row.lastName}`.trim();
  const tier = memberTier(row, tiers);
  const badge =
    row.type === "ADMIN"
      ? ADMIN_BADGE
      : context.hasTiers && row.tierName
        ? { name: row.tierName, colour: tier?.colour }
        : null;

  return (
    <PersonRow
      name={name}
      photo={row.photo}
      userRole={row.userRole}
      href={userPath(row.id)}
      busy={busyLabel}
      meta={badge ? <TierCapsule tier={badge} /> : undefined}
      trailing={<ClubMemberMenu row={row} context={context} onAction={onAction} />}
    />
  );
}

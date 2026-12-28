"use client";

import { Icon, type IconName } from "~/components/ui/Icon";
import { Menu, type MenuItem } from "~/components/ui/Menu";
import type { ClubMemberRow } from "~/lib/app-api/types/clubs";
import { type ClubMemberAction, type MemberActionContext, memberActions } from "../../logic/people";

const LABELS: Record<ClubMemberAction, string> = {
  makeAdmin: "Make an Admin",
  removeAdmin: "Remove as an Admin",
  changeTier: "Change Tier",
  remove: "Remove",
};

/**
 * The row's ⋯ button, by member id. `PersonRow` swaps that button for the busy label while an action
 * runs, so the button a menu or dialog would hand focus back to is gone by the time it closes; the
 * screen finds the new one with this once the row is drawn again.
 */
export const menuButtonId = (userId: string) => `member-actions-${userId}`;

const ICONS: Record<ClubMemberAction, IconName> = {
  makeAdmin: "user-plus",
  removeAdmin: "user-minus",
  changeTier: "ticket",
  remove: "trash",
};

/**
 * The ⋯ menu on a member row (`ClubMembersListView.swift:293-358`). Which rows it offers is
 * `memberActions`; this only draws them and calls back. A row with nothing to offer draws no button
 * at all, as iOS's `Menu` is inside the admin check.
 */
export function ClubMemberMenu({
  row,
  context,
  onAction,
}: {
  row: ClubMemberRow;
  context: MemberActionContext;
  onAction: (action: ClubMemberAction) => void;
}) {
  const actions = memberActions(row, context);
  if (actions.length === 0) return null;

  const name = `${row.firstName} ${row.lastName}`.trim();
  const items: MenuItem[] = actions.map((action) => ({
    label: LABELS[action],
    icon: ICONS[action],
    ...(action === "remove" ? { tone: "danger" as const } : {}),
    onSelect: () => onAction(action),
  }));

  return (
    <Menu
      items={items}
      side="bottom"
      align="end"
      className="shrink-0"
      trigger={(props) => (
        <button
          {...props}
          // The screen puts focus back here once an action is done (`focusRowMenu`).
          id={menuButtonId(row.id)}
          // Every row's button says the same word, so the name goes into the accessible name.
          aria-label={`Actions for ${name}`}
          className="flex h-11 w-11 items-center justify-center rounded-full text-fg-muted transition-colors hover:bg-glass hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <Icon name="ellipsis-horizontal" className="h-5 w-5" />
        </button>
      )}
    />
  );
}

"use client";

import { Icon, type IconName } from "~/components/ui/Icon";
import { Menu, type MenuItem } from "~/components/ui/Menu";
import type { ParticipantRow } from "~/lib/app-api/types/events";
import { type ActionContext, type ParticipantAction, participantActions } from "../../logic/participant-actions";

const LABELS: Record<ParticipantAction, string> = {
  makeCoHost: "Make a Co-Host",
  removeCoHost: "Remove as a Co-Host",
  markArrived: "Arrived",
  markNotShown: "Not Shown",
  resetStatus: "Reset Status",
  refund: "Kick & Refund",
  report: "Report",
  remove: "Remove",
};

const ICONS: Record<ParticipantAction, IconName> = {
  makeCoHost: "user-plus",
  removeCoHost: "user-minus",
  markArrived: "check-circle",
  markNotShown: "x-circle",
  resetStatus: "arrow-path",
  refund: "banknotes",
  report: "flag",
  remove: "trash",
};

/**
 * The ⋯ menu on a participant row (`UsersListView.swift:592-700`). Which rows it offers is
 * `participantActions`; this only draws them and calls back.
 *
 * **Report is disabled here.** Ticket 2.5 owns the web report flow and is being built in parallel,
 * so the row keeps its place and stays reachable by keyboard rather than appearing later and moving
 * everything under it. Wiring it is one import.
 */
export function ParticipantMenu({
  row,
  context,
  onAction,
}: {
  row: ParticipantRow;
  context: ActionContext;
  onAction: (action: ParticipantAction) => void;
}) {
  const actions = participantActions(row, context);
  if (actions.length === 0) return null;

  const name = `${row.firstName} ${row.lastName}`.trim();
  const items: MenuItem[] = actions.map((action) => ({
    label: LABELS[action],
    icon: ICONS[action],
    onSelect: () => onAction(action),
    // Ticket 2.5 builds the report sheet; until then the row is there but does nothing.
    ...(action === "report" ? { disabled: true } : {}),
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

"use client";

import { useState } from "react";
import { Avatar } from "~/components/ui/Avatar";
import { Button } from "~/components/ui/Button";
import { QuantityStepper } from "~/components/ui/QuantityStepper";
import { Sheet } from "~/components/ui/Sheet";
import type { LocationStatus, ParticipantRow } from "~/lib/app-api/types/events";
import {
  arrivedCount,
  checkInBody,
  checkInTarget,
  hasArrivalCounts,
  isEdited,
  moveBuyer,
  setArrived,
  stepperBounds,
  ticketsSubtitle,
} from "../../logic/participant-tickets";

const BUYER_OPTIONS: { status: LocationStatus; label: string }[] = [
  { status: "ARRIVED", label: "Arrived" },
  { status: "NOT_SHOWN", label: "Not Shown" },
  { status: "NONE", label: "Reset" },
];

/**
 * One participant's tickets (`Tickets/ParticipantTicketsSheet.swift`): what they bought, how many of
 * them have arrived, and — for a host or co-host — the controls to change both.
 *
 * The draft is the sheet's own copy, so the list behind it only changes when the save succeeds, and
 * a background refresh never moves what is being edited. Everyone else reads the list: no stepper,
 * no buyer control, no button.
 */
export function ParticipantTicketsSheet({
  row,
  canCheckIn,
  busy,
  onSave,
  onClose,
}: {
  row: ParticipantRow;
  /** Host or co-host: iOS passes a save function only to them (`ParticipantTicketsSheet.swift:64`). */
  canCheckIn: boolean;
  busy: boolean;
  onSave: (body: ReturnType<typeof checkInBody>) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(row);
  const name = `${row.firstName} ${row.lastName}`.trim();
  const editable = canCheckIn && hasArrivalCounts(row);
  // The list never marks a host or co-host, so neither does the sheet (rule 34).
  const showsBuyer = editable && row.type === "NORMAL";
  const target = editable ? checkInTarget(draft, row) : null;
  const unmarked = showsBuyer && draft.locationStatus === "NONE" && arrivedCount(draft) > 0;

  return (
    <Sheet
      title="Tickets"
      hideTitle
      onClose={onClose}
      busy={busy}
      footer={
        target && (
          <Button
            fullWidth
            loading={busy}
            loadingLabel="Saving…"
            onClick={() => onSave(checkInBody(target, row))}
          >
            {isEdited(draft, row) ? "Save" : "Check in everyone"}
          </Button>
        )
      }
    >
      <div className="flex items-center gap-3 pb-4">
        <Avatar src={row.photo} name={name} size={50} decorative />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-fg">{name}</p>
          <p className="text-xs text-fg-muted">{ticketsSubtitle(draft)}</p>
        </div>
      </div>

      {showsBuyer && (
        <div className="pb-4">
          <div role="group" aria-label={`${row.firstName}'s status`} className="flex gap-1.5 rounded-xl bg-fill p-1">
            {BUYER_OPTIONS.map((option) => {
              const on = draft.locationStatus === option.status;
              return (
                <button
                  key={option.status}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setDraft((person) => moveBuyer(person, option.status))}
                  className={`h-9 flex-1 rounded-lg text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
                    on ? "bg-primary text-on-primary" : "text-fg-muted hover:bg-fill-strong hover:text-fg"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
          {unmarked && (
            <p className="mt-2 text-xs text-amber-300">
              {row.firstName} isn&apos;t marked yet. Buyers who aren&apos;t marked get a no-show when the event ends.
            </p>
          )}
        </div>
      )}

      <ul className="divide-y divide-hairline border-t border-hairline">
        {(draft.tickets ?? []).map((ticket, index) => {
          const arrived = ticket.arrivedQuantity;
          const bounds = stepperBounds(draft, ticket);
          return (
            <li key={ticket.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-fg">{ticket.name}</p>
                <p className="text-xs text-fg-muted">
                  {arrived === undefined ? `× ${ticket.quantity}` : `${arrived} of ${ticket.quantity} arrived`}
                </p>
              </div>
              {editable && arrived !== undefined && (
                <QuantityStepper
                  value={arrived}
                  label={ticket.name}
                  canRemove={bounds.canRemove}
                  canAdd={bounds.canAdd}
                  onChange={(next) => setDraft((person) => setArrived(person, index, next))}
                />
              )}
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}

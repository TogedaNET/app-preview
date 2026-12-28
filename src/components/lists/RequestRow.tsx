"use client";

import type { ReactNode } from "react";
import { PersonRow } from "~/components/lists/PersonRow";
import { Button } from "~/components/ui/Button";
import type { PersonRowData } from "~/lib/app-api/types/events";
import { userPath } from "~/lib/links/urls";

/**
 * One join request (iOS `UserRequestComponent`): the person, how long their request has left,
 * whatever that request carries, and Confirm / Delete.
 *
 * iOS has **one** such component for both screens, with an optional `tier` (a club request) and
 * optional `tickets` (a ticketed event's). The web keeps that: this row is the shared half, and
 * `meta` is the slot the two features fill — `features/events`'s `JoinRequestRowView` with the
 * ticket pills, `features/clubs`'s `ClubRequestRowView` with the tier capsule.
 *
 * The buttons sit under the name on a phone and beside it from `sm`, because two 44 px buttons and a
 * 60 px photo do not fit a 390 px row.
 */
export function RequestRow({
  person,
  expiry,
  meta,
  busy,
  onDecide,
}: {
  person: PersonRowData;
  /** "3 days left", already formatted; null when the backend sent no expiry. */
  expiry?: string | null;
  /** The tier capsule or the ticket pills. */
  meta?: ReactNode;
  /** Which of this row's two buttons is waiting on the server, if either. */
  busy: "ACCEPT" | "DENY" | null;
  onDecide: (action: "ACCEPT" | "DENY") => void;
}) {
  const name = `${person.firstName} ${person.lastName}`.trim();

  return (
    <div className="flex flex-col gap-2 py-1 sm:flex-row sm:items-center sm:gap-3">
      <div className="min-w-0 flex-1">
        <PersonRow
          name={name}
          photo={person.photo}
          userRole={person.userRole}
          href={userPath(person.id)}
          meta={
            (expiry ?? meta) ? (
              <span className="flex flex-wrap items-center gap-1.5">
                {expiry && <span className="text-xs text-fg-muted">{expiry}</span>}
                {meta}
              </span>
            ) : undefined
          }
        />
      </div>

      <div className="flex shrink-0 gap-2.5 pl-18 sm:pl-0">
        <Button
          size="sm"
          fullWidth
          loading={busy === "ACCEPT"}
          loadingLabel="Confirming…"
          softDisabled={busy === "DENY"}
          aria-label={`Confirm ${name}`}
          onClick={() => onDecide("ACCEPT")}
        >
          Confirm
        </Button>
        <Button
          size="sm"
          variant="secondary"
          fullWidth
          loading={busy === "DENY"}
          loadingLabel="Deleting…"
          softDisabled={busy === "ACCEPT"}
          aria-label={`Delete ${name}'s request`}
          onClick={() => onDecide("DENY")}
        >
          Delete
        </Button>
      </div>
    </div>
  );
}

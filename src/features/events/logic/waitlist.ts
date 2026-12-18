// Pulling waitlisted people into the participants list (SPEC rule 20,
// `EventViewModel.swift:312-331`). Pure: the arithmetic that decides who moved is the whole point.
import type { ParticipantRow, PersonRowData } from "~/lib/app-api/types/events";

/**
 * After a participant is removed the server moves the first people on the waitlist in. Comparing the
 * waitlist as it was with its freshly read first page says who left the front of it:
 * - the new first person's position in the old list is how many moved;
 * - a new page that shares nobody with the old one means the whole old list moved.
 *
 * `alreadyIn` keeps someone who is already a participant from being added twice.
 */
export function movedFromWaitlist(
  before: readonly PersonRowData[],
  afterFirstPage: readonly PersonRowData[],
  alreadyIn: ReadonlySet<string>,
): PersonRowData[] {
  const first = afterFirstPage[0];
  const stillThere = first ? before.findIndex((person) => person.id === first.id) : -1;
  const movedCount = stillThere >= 0 ? stillThere : before.length;
  return before.slice(0, movedCount).filter((person) => !alreadyIn.has(person.id));
}

/**
 * A person who just moved in, as a participant row. A check-in event starts them at NOT_SHOWN, as
 * iOS does (`EventViewModel.swift:327`); they have no tickets, because an open event's waitlist is
 * not ticketed.
 */
export function waitlistedAsParticipant(
  person: PersonRowData,
  needsLocationalConfirmation: boolean,
): ParticipantRow {
  return {
    ...person,
    type: "NORMAL",
    locationStatus: needsLocationalConfirmation ? "NOT_SHOWN" : "NONE",
    guests: 0,
  };
}

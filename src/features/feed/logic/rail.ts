// The right rail's "Your next events" (web-only: ARCHITECTURE §8 gives desktop a rail, and iOS has
// no equivalent). Pure.
import type { EventCardData } from "~/lib/app-api/types/users";
import { parseDate } from "~/lib/format/dates";

/** How many the rail shows. */
export const RAIL_EVENTS = 3;

/**
 * The viewer's own events that are still ahead of them, soonest first. An event that has started or
 * ended is not next, and one with no date at all cannot be ordered among them, so neither appears.
 */
export function upcomingEvents(
  events: readonly EventCardData[],
  now: Date,
  limit: number = RAIL_EVENTS,
): EventCardData[] {
  return events
    .flatMap((event) => {
      if (event.status !== "NOT_STARTED") return [];
      const from = parseDate(event.fromDate);
      if (from === null || from.getTime() < now.getTime()) return [];
      return [{ event, at: from.getTime() }];
    })
    .sort((a, b) => a.at - b.at)
    .slice(0, limit)
    .map((entry) => entry.event);
}

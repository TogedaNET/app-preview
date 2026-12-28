// The event page's info rows, as iOS writes them (`AllEventTabsView.swift`). Pure: the page renders
// what these return, so every rule has a test instead of hiding in JSX.
import { dateAndTime } from "~/lib/format/dates";
import { formatPriceRange } from "~/lib/format/money";
import { formatBigNumbers } from "~/lib/format/numbers";
import { locationCityAndCountry } from "~/lib/format/text";
import type { BaseLocation, Post } from "~/lib/api/types";

/** A row: a bold line and the grey line under it. */
export type Row = { title: string; subtitle: string };

/**
 * The date row. iOS compares the two *formatted* dates, so an event that runs 20:00 → 23:00 on one
 * day shows that day once ("Today", "24.05"), and only the times carry the range.
 */
export function eventDateRow(from: Date | null, to: Date | null, now: Date): Row {
  if (!from) return { title: "Any Day", subtitle: "There is no fixed Date&Time." };
  const start = dateAndTime(from, now);
  if (!to) return { title: start.date, subtitle: start.time };
  const end = dateAndTime(to, now);
  return {
    title: start.date === end.date ? start.date : `${start.date} - ${end.date}`,
    subtitle: `${start.time} - ${end.time}`,
  };
}

/** The location row: the city and country, then the address — or what replaces it. */
export function eventLocationRow(location: BaseLocation, exact: boolean): Row {
  return {
    title: locationCityAndCountry(location),
    subtitle: exact
      ? (location.address ?? location.name)
      : "The exact location will be revealed upon joining.",
  };
}

/** "Participants 12/30", or "Participants 12" when the event has no cap. */
export function participantsTitle(count: number, maximumPeople: number | null | undefined): string {
  const people = formatBigNumbers(count);
  return maximumPeople == null
    ? `Participants ${people}`
    : `Participants ${people}/${formatBigNumbers(maximumPeople)}`;
}

/**
 * "3 Mutuals · 2 Waiting". iOS's own rule, oddities included: the mutuals part shows when there are
 * mutuals *or* nobody is waiting (so a quiet event reads "0 Mutual"), and "Mutual" is singular for
 * anything that is not above 1.
 */
export function participantsSubtitle(mutuals: number, waiting: number): string {
  const parts: string[] = [];
  if (mutuals > 0 || waiting === 0) {
    parts.push(`${formatBigNumbers(mutuals)} ${mutuals > 1 ? "Mutuals" : "Mutual"}`);
  }
  if (waiting > 0) parts.push(`${formatBigNumbers(waiting)} Waiting`);
  return parts.join(" · ");
}

/** The access row: "Public (Ask To Join)" and the sentence that explains it. */
export function eventAccessRow(accessibility: Post["accessibility"], askToJoin: boolean): Row {
  const name = accessibility === "PRIVATE" ? "Private" : "Public";
  const subtitle =
    accessibility === "PRIVATE"
      ? "Only invited guests can join this event."
      : askToJoin
        ? "This event is open to the public, but you'll need approval from the organizer to join."
        : "Everyone can join the event.";
  return { title: askToJoin ? `${name} (Ask To Join)` : name, subtitle };
}

/** The price row: "Tickets", "Free" or "Paid", and what it costs per person. */
export function eventPriceRow(
  event: Pick<Post, "payment" | "toPayment"> & { currencySymbol: string },
): Row {
  if (event.toPayment != null) {
    return {
      title: "Tickets",
      subtitle: `${formatPriceRange(event.payment, event.toPayment, event.currencySymbol)} per person`,
    };
  }
  if (event.payment <= 0) return { title: "Free", subtitle: "No payment required" };
  // iOS puts a space after the symbol here and always two decimals: "€ 20.00 per person".
  return {
    title: "Paid",
    subtitle: `${event.currencySymbol} ${event.payment.toFixed(2)} per person`,
  };
}

/** The check-in row, which a participant who has location switched off cannot act on. */
export function checkInRow(): Row {
  return {
    title: "Confirm Location",
    subtitle:
      "You will have to confirm your attendance once you reach the destination via the app. Failing to do so may result in being marked as a no-show.",
  };
}

/**
 * What the check-in row says instead when the viewer cannot be located: the host marks them as
 * arrived (iOS passes this to `LocationOffBubble`). The host's name is bold on iOS; the web renders
 * the name in its own element, so the copy comes back split.
 */
export function checkInWithoutLocation(hostFirstName: string): [string, string, string] {
  return [
    "You can't check in yourself. At the venue, ask ",
    hostFirstName,
    " or a co-host to mark you as arrived, or you may be marked as a no-show.",
  ];
}

/** Only a participant needs the location-off note: a host or co-host marks other people as arrived. */
export function marksOtherPeople(role: Post["currentUserRole"]): boolean {
  return role === "HOST" || role === "CO_HOST";
}

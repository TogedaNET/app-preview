// The chips under a feed card, in iOS's order (PostTags.swift, ClubCellTags.swift). Pure, and run
// in the browser: the dates are written in the viewer's own time zone, not the server's.
import type { IconName } from "~/components/ui/Icon";
import type { FeedClub, FeedEvent } from "~/lib/app-api/types/feed";
import { dateAndTime, parseDate } from "~/lib/format/dates";
import { formatBigNumbers } from "~/lib/format/numbers";
import { truncatedText } from "~/lib/format/text";
import { participantsLabel } from "./cards";

export type CardTag = { icon: IconName; label: string };

/** iOS cuts a card's place at 25 characters plus "..." (`PostTags.swift:48`). */
export const MAX_PLACE_LENGTH = 25;

/** "PUBLIC" → "Public", as Swift's `.capitalized` writes it. */
const accessibilityLabel = (value: FeedEvent["accessibility"]): string =>
  value.charAt(0) + value.slice(1).toLowerCase();

/** How you get in: a request, or the event's own visibility (`PostTags.swift:57-61`). */
const accessLabel = (entity: Pick<FeedEvent, "askToJoin" | "accessibility">): string =>
  entity.askToJoin ? "Ask to join" : accessibilityLabel(entity.accessibility);

/**
 * The date chip: one day, a range, or "Any Day" when the event has no dates at all
 * (`PostTags.swift:22-40`). A `toDate` without a `fromDate` is no date either — iOS reads the pair
 * and then the start alone, and falls through to "Any Day" when neither is there.
 */
function dateLabel(event: Pick<FeedEvent, "fromDate" | "toDate">, now: Date): string {
  const from = parseDate(event.fromDate);
  if (from === null) return "Any Day";
  const to = parseDate(event.toDate);
  const start = dateAndTime(from, now).date;
  if (to === null) return start;
  const end = dateAndTime(to, now).date;
  return start === end ? start : `${start} - ${end}`;
}

/** The time chip, only for an event that starts at a time (`PostTags.swift:42-46`). */
function timeLabel(event: Pick<FeedEvent, "fromDate" | "toDate">, now: Date): string | null {
  const from = parseDate(event.fromDate);
  if (from === null) return null;
  const to = parseDate(event.toDate);
  const start = dateAndTime(from, now).time;
  if (to === null) return start;
  const end = dateAndTime(to, now).time;
  return start === end ? start : `${start} - ${end}`;
}

/** How many are going: "12" on its own, "12/30" when the host set a maximum. */
export function goingLabel(event: Pick<FeedEvent, "participantsCount" | "maximumPeople">): string {
  return participantsLabel(
    formatBigNumbers(event.participantsCount),
    event.maximumPeople === undefined ? null : formatBigNumbers(event.maximumPeople),
  );
}

/** An event's chips, in iOS's order: price, date, time, who is going, where, how you get in. */
export function eventTags(event: FeedEvent, now: Date): CardTag[] {
  const tags: CardTag[] = [{ icon: "ticket", label: event.price }];
  tags.push({ icon: "calendar", label: dateLabel(event, now) });
  const time = timeLabel(event, now);
  if (time !== null) tags.push({ icon: "clock", label: time });
  tags.push({ icon: "users", label: goingLabel(event) });
  tags.push({ icon: "map-pin", label: truncatedText(event.place, MAX_PLACE_LENGTH) });
  tags.push({ icon: "globe-alt", label: accessLabel(event) });
  if (event.needsLocationalConfirmation) tags.push({ icon: "viewfinder-circle", label: "Confirm Location" });
  if (event.hasTierLimit) tags.push({ icon: "rectangle-stack", label: "Tier Limit" });
  return tags;
}

/** A club's chips (`ClubCellTags.swift`): where it is, how you get in, how many are in, its tiers. */
export function clubTags(club: FeedClub): CardTag[] {
  const tags: CardTag[] = [
    { icon: "map-pin", label: truncatedText(club.place, MAX_PLACE_LENGTH) },
    { icon: "globe-alt", label: accessLabel(club) },
    { icon: "users", label: formatBigNumbers(club.membersCount) },
  ];
  if (club.hasTiers) tags.push({ icon: "rectangle-stack", label: "Has Tiers" });
  return tags;
}

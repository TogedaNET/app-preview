import type { EventCardData } from "~/lib/app-api/types/users";
import { dateAndTime, parseDate } from "~/lib/format/dates";
import { formatBigNumbers } from "~/lib/format/numbers";
import { locationCityAndCountry } from "~/lib/format/text";
import { eventPath } from "~/lib/links/urls";
import { CardFact, PhotoCardFrame } from "./parts";

/** The date line: iOS's own date, "Ended" in red, or "Anyday" (`EventComponent.swift:52-85`). */
function dateFact(event: EventCardData, now: Date): { label: string; ended: boolean } {
  const ended = event.status === "HAS_ENDED";
  const from = parseDate(event.fromDate);
  if (ended) return { label: "Ended", ended };
  if (from === null) return { label: "Anyday", ended };
  return { label: dateAndTime(from, now).date, ended };
}

/**
 * An event as a compact photo card (iOS `EventComponent`): "Hosted" when it's the viewer's own, the
 * host's name, the title, then the date, how many are going and the city.
 *
 * The shared card of ARCHITECTURE §10: the profile's Events strip uses it now, the feed (2.1) and
 * the user-events list (1.9) later. A whole `PostResponseDto` satisfies `EventCardData`.
 */
export function EventCard({ event, viewerId }: { event: EventCardData; viewerId: string }) {
  const date = dateFact(event, new Date());
  const going =
    event.maximumPeople === undefined
      ? formatBigNumbers(event.participantsCount)
      : `${formatBigNumbers(event.participantsCount)}/${formatBigNumbers(event.maximumPeople)}`;

  return (
    <PhotoCardFrame href={eventPath(event.id)} image={event.image} label={event.title}>
      {event.owner.id === viewerId && <span className="text-xs font-semibold text-fg-soft">Hosted</span>}
      <span className="truncate text-xs font-semibold text-fg-soft">
        {event.owner.firstName} {event.owner.lastName}
      </span>
      <span className="line-clamp-2 text-sm font-bold text-fg">{event.title}</span>
      <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
        <CardFact icon="calendar" tone={date.ended ? "red" : undefined}>
          {date.label}
        </CardFact>
        <CardFact icon="users">{going}</CardFact>
      </span>
      <CardFact icon="map-pin">{locationCityAndCountry(event.location)}</CardFact>
    </PhotoCardFrame>
  );
}

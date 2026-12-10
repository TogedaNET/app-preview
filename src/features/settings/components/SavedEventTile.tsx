import Link from "next/link";
import { Icon } from "~/components/ui/Icon";
import { formatBigNumbers } from "~/lib/format/numbers";
import { formatCardDate, parseDate } from "~/lib/format/dates";
import { eventPath } from "~/lib/links/urls";
import type { SavedEvent } from "~/lib/app-api/types/users";

/**
 * A port of iOS `EventComponent` (`Core/ProfileView/View/Components/EventComponent.swift`): a 2:3
 * photo with a bottom gradient and, over it, "Hosted" when it is yours, the owner's name, the title
 * at two lines, the date, the participants and the place.
 *
 * **Not** 2.1's `EventCard`, which ports the much larger `PostCell`. This lives in the feature
 * because only this feature needs it today; CLAUDE.md's rule is that the *second* caller makes a
 * piece shared, and the likely second and third are 1.7's profile grid and 4.4's club events.
 * Whoever gets there moves it to `components/entity/EventTile.tsx`.
 */
export function SavedEventTile({ event }: { event: SavedEvent }) {
  const ended = event.status === "HAS_ENDED";
  const from = parseDate(event.fromDate);
  // iOS: the date, else "Ended", else "Anyday" (`EventComponent.swift:56-91`).
  const when = ended ? "Ended" : from ? formatCardDate(from) : "Anyday";
  const people =
    event.maximumPeople === undefined
      ? formatBigNumbers(event.participantsCount)
      : `${formatBigNumbers(event.participantsCount)}/${formatBigNumbers(event.maximumPeople)}`;

  return (
    <Link
      href={eventPath(event.id)}
      className="group relative block aspect-2/3 overflow-hidden rounded-2xl bg-fill-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
    >
      {event.photo && (
        // eslint-disable-next-line @next/next/no-img-element -- photos come straight from S3; next/image would proxy every tile through our server
        <img
          src={event.photo}
          alt=""
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover transition-transform motion-safe:group-hover:scale-105"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-canvas via-canvas/40 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 space-y-1 p-3">
        {event.ownedByMe && <p className="text-xs font-semibold text-fg-soft">Hosted</p>}
        <p className="truncate text-xs font-semibold text-fg-soft">{event.ownerName}</p>
        <h3 className="line-clamp-2 text-sm font-bold text-fg">{event.title}</h3>
        <div className="flex flex-wrap gap-x-3 gap-y-1 pt-0.5 text-xs font-semibold">
          <span className={`flex items-center gap-1 ${ended ? "text-red-400" : "text-fg-soft"}`}>
            <Icon name="calendar" className="h-3.5 w-3.5 shrink-0" aria-hidden />
            {when}
          </span>
          <span className="flex items-center gap-1 text-fg-soft">
            <Icon name="users" className="h-3.5 w-3.5 shrink-0" aria-hidden />
            {people}
          </span>
        </div>
        {event.place && (
          <p className="flex items-center gap-1 text-xs font-semibold text-fg-soft">
            <Icon name="map-pin" className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span className="truncate">{event.place}</span>
          </p>
        )}
      </div>
    </Link>
  );
}

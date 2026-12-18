import Link from "next/link";
import { CardFact } from "~/features/feed/components/parts";
import { Icon } from "~/components/ui/Icon";
import type { MapEvent } from "~/lib/app-api/types/map";
import { dateAndTime, formatCardDate, parseDate, weekdayName } from "~/lib/format/dates";
import { formatPriceRange } from "~/lib/format/money";
import { formatBigNumbers } from "~/lib/format/numbers";
import { eventPath } from "~/lib/links/urls";

/** "Monday, 22 Dec at 18:30", or "Anyday" when the event has no start (iOS `EventMapPreview`). */
function when(value: string | undefined, now: Date): string | null {
  const date = parseDate(value);
  if (date === null) return null;
  return `${weekdayName(date)}, ${formatCardDate(date, now)} at ${dateAndTime(date, now).time}`;
}

/**
 * One event as the map draws it (iOS `EventMapPreview`): the photo, the title, when it runs from and
 * to, where it is, then how many are going and what it costs.
 *
 * Its own card rather than a variant of the feed's `EventCard`, which is a vertical photo card: this
 * one is horizontal and carries the times and the address. Folding the two together waits for 2.1.
 */
export function MapEventPreview({ event }: { event: MapEvent }) {
  const now = new Date();
  const from = when(event.fromDate, now);
  const to = when(event.toDate, now);
  const going =
    event.maximumPeople === undefined
      ? formatBigNumbers(event.participantsCount)
      : `${formatBigNumbers(event.participantsCount)}/${formatBigNumbers(event.maximumPeople)}`;
  const where = [event.address, event.place].filter((part) => part !== null && part !== "").join(", ");

  return (
    <Link
      href={eventPath(event.id)}
      className="flex h-full flex-col rounded-2xl border border-hairline bg-surface/95 backdrop-blur focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
    >
      <div className="flex items-start gap-2.5 p-3">
        <div className="size-20 shrink-0 overflow-hidden rounded-xl bg-fill-strong">
          {event.image !== null && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={event.image}
              alt=""
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover object-center"
            />
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <span className="line-clamp-2 text-sm font-bold text-fg">{event.title}</span>
          <span className="truncate text-xs font-semibold text-fg-muted">
            {from === null ? "Anyday" : `from: ${from}`}
          </span>
          {to !== null && <span className="truncate text-xs font-semibold text-fg-muted">{`to: ${to}`}</span>}
          {where !== "" && <span className="truncate text-xs text-fg-muted">{where}</span>}
        </div>
      </div>
      <div className="mt-auto flex items-center gap-6 px-3 pb-3">
        <CardFact icon="users">{going}</CardFact>
        <CardFact icon="banknotes">
          {formatPriceRange(event.payment, event.toPayment, event.currencySymbol)}
        </CardFact>
        <Icon name="chevron-right" className="ml-auto h-4 w-4 shrink-0 text-fg-muted" aria-hidden />
      </div>
    </Link>
  );
}

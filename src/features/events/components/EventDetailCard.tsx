// The event page's details card: organizer, date and time, place, access and price.
import type { Post } from "~/lib/api/types";
import { isTicketed } from "~/features/tickets/logic/ticketing";
import { formatPriceRange } from "~/lib/format/money";
import { formatFullDate, isToday } from "~/lib/format/dates";
import HostRow from "~/components/entity/HostRow";
import { Section } from "~/components/ui/Section";
import EventDateFormatter from "~/components/entity/EventDateFormatter";
import { Icon } from "~/components/ui/Icon";
import { AddToCalendar } from "~/features/sharing/components/AddToCalendar";
import type { CalendarEvent } from "~/lib/links/calendar";

/** `calendar` is the event as a calendar entry (toCalendarEvent): the page builds it from the viewer. */
export function EventDetailCard({ event, calendar }: { event: Post; calendar: CalendarEvent }) {
  const ownerName = `${event.owner.firstName} ${event.owner.lastName}`;
  const ownerPhoto = event.owner.profilePhotos[0];
  const loc = event.location;

  return (
    <Section title="Event details" blur>

      <ul className="space-y-4">
        {/* Organizer */}
        <li>
          <HostRow name={ownerName} photo={ownerPhoto} type="event" />
        </li>

        {/* Date & time */}
        <li className="flex items-start gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center text-fg-muted">
            <Icon name="calendar" className="h-5 w-5" />
          </span>
          <div>
            {event.fromDate && event.toDate ? (
              <>
                <p className="text-sm font-medium text-fg">
                  <EventDateFormatter fromDate={event.fromDate} toDate={event.toDate} />
                </p>
                <p className="text-xs text-fg-muted">
                  {isToday(event.fromDate) ? "Today · " : ""}
                  {formatFullDate(event.fromDate)}
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-medium text-fg">Any Day</p>
                <p className="text-xs text-fg-muted">No fixed Date & Time</p>
              </>
            )}
            <AddToCalendar event={calendar} />
          </div>
        </li>

        {/* Location */}
        <li className="flex items-start gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center text-fg-muted">
            <Icon name="map-pin" className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-medium text-fg">
              {loc.city}, {loc.country}
            </p>
            <p className="text-xs text-fg-muted">
              {event.askToJoin
                ? "Exact location will be revealed upon joining"
                : (loc.name ?? loc.address ?? "Exact location available after joining")}
            </p>
          </div>
        </li>

        {/* Accessibility */}
        <li className="flex items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center text-fg-muted">
            <Icon name="user-group" className="h-5 w-5" />
          </span>
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${event.accessibility === "PUBLIC"
                ? "bg-emerald-500/20 text-emerald-300"
                : "bg-amber-500/20 text-amber-300"
                }`}
            >
              {event.accessibility === "PUBLIC" ? "Public" : "Private"}
            </span>
            {event.askToJoin && (
              <span className="inline-flex items-center rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-medium text-amber-300">
                Ask to join
              </span>
            )}
          </div>
        </li>

        {/* Price */}
        <li className="flex items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center text-fg-muted">
            <Icon name="banknotes" className="h-5 w-5" />
          </span>
          <div className="flex items-center gap-2">
            {/* A ticketed event says so; its tickets are picked in the join sheet. */}
            {isTicketed(event) && <span className="text-sm font-semibold text-fg">Tickets</span>}
            <span className="inline-flex items-center rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
              {formatPriceRange(event.payment, event.toPayment, event.currency?.symbol ?? "")}
            </span>
          </div>
        </li>
      </ul>
    </Section>
  );
}

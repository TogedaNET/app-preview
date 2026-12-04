// The event page's details card: organizer, date and time, place, access and price.
import type { Post } from "~/lib/api/types";
import { isTicketed } from "~/features/tickets/logic/ticketing";
import { formatPriceRange } from "~/lib/format/money";
import { formatFullDate, isToday } from "~/lib/format/dates";
import HostRow from "~/components/entity/HostRow";
import EventDateFormatter from "~/components/entity/EventDateFormatter";

export function EventDetailCard({ event }: { event: Post }) {
  const ownerName = `${event.owner.firstName} ${event.owner.lastName}`;
  const ownerPhoto = event.owner.profilePhotos[0];
  const loc = event.location;

  return (
    <section className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-sm">
      <h2 className="mb-4 text-xs font-semibold uppercase tracking-widest text-stone-400">
        Event details
      </h2>

      <ul className="space-y-4">
        {/* Organizer */}
        <li>
          <HostRow name={ownerName} photo={ownerPhoto} type="event" />
        </li>

        {/* Date & time */}
        <li className="flex items-start gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center text-stone-400">
            <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5" />
            </svg>
          </span>
          <div>
            {event.fromDate && event.toDate ? (
              <>
                <p className="text-sm font-medium text-white">
                  <EventDateFormatter fromDate={event.fromDate} toDate={event.toDate} />
                </p>
                <p className="text-xs text-stone-400">
                  {isToday(event.fromDate) ? "Today · " : ""}
                  {formatFullDate(event.fromDate)}
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-medium text-white">Any Day</p>
                <p className="text-xs text-stone-400">No fixed Date & Time</p>
              </>
            )}
          </div>
        </li>

        {/* Location */}
        <li className="flex items-start gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center text-stone-400">
            <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z" />
            </svg>
          </span>
          <div>
            <p className="text-sm font-medium text-white">
              {loc.city}, {loc.country}
            </p>
            <p className="text-xs text-stone-400">
              {event.askToJoin
                ? "Exact location will be revealed upon joining"
                : (loc.name ?? loc.address ?? "Exact location available after joining")}
            </p>
          </div>
        </li>

        {/* Accessibility */}
        <li className="flex items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center text-stone-400">
            <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M18 18.72a9.094 9.094 0 0 0 3.741-.479 3 3 0 0 0-4.682-2.72m.94 3.198.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0 1 12 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 0 1 6 18.719m12 0a5.971 5.971 0 0 0-.941-3.197m0 0A5.995 5.995 0 0 0 12 12.75a5.995 5.995 0 0 0-5.058 2.772m0 0a3 3 0 0 0-4.681 2.72 8.986 8.986 0 0 0 3.74.477m.94-3.197a5.971 5.971 0 0 0-.94 3.197M15 6.75a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm6 3a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Zm-13.5 0a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Z" />
            </svg>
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
          <span className="flex h-8 w-8 shrink-0 items-center justify-center text-stone-400">
            <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18.75a60.07 60.07 0 0 1 15.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 0 1 3 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 0 0-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 0 1-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 0 0 3 15h-.75M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm3 0h.008v.008H18V10.5Zm-12 0h.008v.008H6V10.5Z" />
            </svg>
          </span>
          <div className="flex items-center gap-2">
            {/* A ticketed event says so; its tickets are picked in the join sheet. */}
            {isTicketed(event) && <span className="text-sm font-semibold text-white">Tickets</span>}
            <span className="inline-flex items-center rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
              {formatPriceRange(event.payment, event.toPayment, event.currency?.symbol ?? "")}
            </span>
          </div>
        </li>
      </ul>
    </section>
  );
}

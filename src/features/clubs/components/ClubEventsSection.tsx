// The club's events strip (iOS `ClubEventsView`): the count and View All beside the heading, then
// the events as the compact photo card both feeds use. iOS hides the whole section once it knows
// the club has none, so the page renders this only when there is at least one.
import Link from "next/link";
import type { EventCardData } from "~/lib/app-api/types/users";
import { Section } from "~/components/ui/Section";
import { formatBigNumbers } from "~/lib/format/numbers";
import { clubPath } from "~/lib/links/urls";
import { EventCard } from "~/features/feed/components/EventCard";

export function ClubEventsSection({ clubId, events, count }: { clubId: string; events: EventCardData[]; count: number }) {
  if (events.length === 0) return null;

  return (
    <Section
      title="Events"
      blur
      className="overflow-hidden"
      aside={
        <span className="flex items-center gap-3">
          <span className="text-sm text-fg-muted">{formatBigNumbers(count)}</span>
          <Link
            href={`${clubPath(clubId)}/events`}
            className="rounded-lg text-sm font-semibold text-fg hover:text-fg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            View All
          </Link>
        </span>
      }
    >
      <ul className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
        {events.map((event) => (
          // iOS's own card for this strip (`ClubEventComponent`) never marks the viewer's own
          // events, so no viewer id is passed: "Hosted" belongs to the profile's strip.
          <li key={event.id} className="w-40 shrink-0 sm:w-44">
            <EventCard event={event} viewerId="" />
          </li>
        ))}
      </ul>
    </Section>
  );
}

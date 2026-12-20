"use client";

import { CardGrid } from "~/components/lists/CardGrid";
import { EventCard } from "~/features/feed/components/EventCard";
import { useClubEvents } from "../hooks/useClubEvents";

/**
 * All of a club's events (iOS `AllClubEventsView`), reached from the club page's Events strip.
 *
 * No viewer id goes to the card: iOS's own card for a club's events (`ClubEventComponent`) has no
 * "Hosted" badge, which is why the strip on the club page doesn't show one either.
 */
export function ClubEventsList({ clubId }: { clubId: string }) {
  const list = useClubEvents(clubId);

  return (
    <CardGrid
      list={list}
      emptyIcon="calendar"
      emptyTitle="No events yet"
      failedTitle="Couldn't load the events"
      lastPageLabel="No more posts"
    >
      {list.items.map((event) => (
        <li key={event.id}>
          <EventCard event={event} viewerId="" />
        </li>
      ))}
    </CardGrid>
  );
}

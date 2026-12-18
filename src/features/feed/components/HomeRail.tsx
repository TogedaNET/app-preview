"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Skeleton } from "~/components/ui/Skeleton";
import { meEventsQuery } from "~/lib/query/users";
import { EventCard } from "./EventCard";
import { RAIL_EVENTS, upcomingEvents } from "../logic/rail";

/**
 * The right rail at 1280 px and wider (ARCHITECTURE §8): the viewer's own next events. iOS has no
 * rail — a phone has nowhere to put one — so this is the web's own, and it is built from the same
 * read and the same card the profile's Events strip uses (ticket 1.7).
 */
export function HomeRail({ viewerId }: { viewerId: string }) {
  // The wrapper is hidden below 1280 px by CSS, as the design system asks, but a hidden component
  // still runs: without this gate every phone would fetch a list nobody can see.
  const [onScreen, setOnScreen] = useState(false);
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 1280px)");
    const update = () => setOnScreen(wide.matches);
    update();
    wide.addEventListener("change", update);
    return () => wide.removeEventListener("change", update);
  }, []);

  const events = useQuery({ ...meEventsQuery(), enabled: onScreen });
  const next = events.data ? upcomingEvents(events.data.items, new Date()) : [];

  return (
    <aside className="w-72 shrink-0" aria-labelledby="rail-next">
      <h2 id="rail-next" className="mb-3 text-sm font-semibold text-fg">
        Your next events
      </h2>

      {events.isPending ? (
        <div className="space-y-3" aria-hidden>
          {Array.from({ length: RAIL_EVENTS }, (_, i) => (
            <Skeleton key={i} className="aspect-[4/5] w-full rounded-2xl" />
          ))}
        </div>
      ) : events.isError ? (
        <p className="text-sm text-fg-muted">Couldn&apos;t load your events.</p>
      ) : next.length === 0 ? (
        <p className="text-sm text-fg-muted">Nothing coming up. Join something below.</p>
      ) : (
        <ul className="space-y-3">
          {next.map((event) => (
            <li key={event.id}>
              <EventCard event={event} viewerId={viewerId} />
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}

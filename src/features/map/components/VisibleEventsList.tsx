"use client";

import { useEffect, useRef } from "react";
import { EmptyState } from "~/components/ui/EmptyState";
import { Skeleton } from "~/components/ui/Skeleton";
import type { MapEvent } from "~/lib/app-api/types/map";
import { MapEventPreview } from "./MapEventPreview";

/**
 * The desktop's list beside the map: what is in view, nearest the middle first. iOS has no desktop,
 * so this surface is the web's (ARCHITECTURE §8) and so is its one interaction rule — a row selects
 * its pin when it is pointed at or focused, rather than on a click, because the click belongs to the
 * event itself, as it does on a phone's card.
 */
export function VisibleEventsList({
  events,
  loading,
  selectedId,
  onSelect,
}: {
  events: readonly MapEvent[];
  loading: boolean;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}) {
  const list = useRef<HTMLUListElement>(null);

  // A pin selected on the map scrolls its row into view.
  useEffect(() => {
    if (selectedId === null) return;
    const row = list.current?.querySelector(`[data-event="${CSS.escape(selectedId)}"]`);
    row?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selectedId]);

  return (
    <aside className="hidden h-full w-90 shrink-0 flex-col border-l border-hairline bg-canvas lg:flex">
      <h2 className="border-b border-hairline px-4 py-3 text-sm font-semibold text-fg">Events in view</h2>
      {loading && events.length === 0 ? (
        <div className="flex flex-col gap-3 p-4">
          {[0, 1, 2].map((row) => (
            <Skeleton key={row} className="h-[170px] rounded-2xl" />
          ))}
        </div>
      ) : events.length === 0 ? (
        <EmptyState icon="map-pin" title="No events in this area." message="Try moving the map or zooming out." />
      ) : (
        <ul ref={list} className="flex flex-col gap-3 overflow-y-auto p-4">
          {events.map((event) => (
            <li
              key={event.id}
              data-event={event.id}
              onMouseEnter={() => onSelect(event.id)}
              onMouseLeave={() => onSelect(null)}
              onFocus={() => onSelect(event.id)}
              onBlur={() => onSelect(null)}
              className={`h-[170px] rounded-2xl ring-focus ${event.id === selectedId ? "ring-2" : ""}`}
            >
              <MapEventPreview event={event} />
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}

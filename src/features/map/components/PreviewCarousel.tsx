"use client";

import { useEffect, useRef } from "react";
import { Icon } from "~/components/ui/Icon";
import type { MapEvent } from "~/lib/app-api/types/map";
import { MapEventPreview } from "./MapEventPreview";

/**
 * The phone's strip of previews over the map (iOS's carousel). Scrolling to a card selects its pin
 * and moves the camera to it; selecting a pin scrolls to its card. The downward swipe that dismisses
 * it on iOS is a Close button here: nothing may be reachable by gesture alone.
 */
export function PreviewCarousel({
  events,
  selectedId,
  onSelect,
  onClose,
}: {
  /** The frozen snapshot: the tapped event first, then the rest by distance from it. */
  events: readonly MapEvent[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  const strip = useRef<HTMLDivElement>(null);
  /** Which card we scrolled to ourselves, so our own scrolling doesn't report back as a choice. */
  const scrolledTo = useRef<string | null>(null);

  // A pin selected on the map brings its card into view.
  useEffect(() => {
    const box = strip.current;
    if (!box || selectedId === null || scrolledTo.current === selectedId) return;
    const card = box.querySelector(`[data-event="${CSS.escape(selectedId)}"]`);
    if (card instanceof HTMLElement) {
      scrolledTo.current = selectedId;
      // The cards are `snap-center`: scrolling to the card's own left edge lands off the snap
      // point, and the browser then corrects it in a second, visible movement.
      const centred = card.offsetLeft - box.offsetLeft - (box.clientWidth - card.clientWidth) / 2;
      box.scrollTo({ left: Math.max(0, centred), behavior: "smooth" });
    }
  }, [selectedId]);

  // Scrolling to a card selects it: iOS's `carouselPosition` binding, read from the scroll position.
  useEffect(() => {
    const box = strip.current;
    if (!box) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const settled = () => {
      const cards = [...box.children].filter((child): child is HTMLElement => child instanceof HTMLElement);
      const middle = box.scrollLeft + box.clientWidth / 2;
      const nearest = cards.reduce<HTMLElement | null>((best, card) => {
        const centre = card.offsetLeft - box.offsetLeft + card.clientWidth / 2;
        if (!best) return card;
        const bestCentre = best.offsetLeft - box.offsetLeft + best.clientWidth / 2;
        return Math.abs(centre - middle) < Math.abs(bestCentre - middle) ? card : best;
      }, null);
      const id = nearest?.dataset.event;
      if (id === undefined || id === selectedId) return;
      scrolledTo.current = id;
      onSelect(id);
    };
    const onScroll = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(settled, 120);
    };
    box.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      box.removeEventListener("scroll", onScroll);
      if (timer) clearTimeout(timer);
    };
  }, [onSelect, selectedId]);

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 lg:hidden">
      <div className="pointer-events-auto flex justify-end px-4 pb-2">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="rounded-full border border-hairline bg-surface/90 p-2 text-fg backdrop-blur focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <Icon name="x-mark" className="h-5 w-5" />
        </button>
      </div>
      <div
        ref={strip}
        className="pointer-events-auto flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {events.map((event) => (
          <div
            key={event.id}
            data-event={event.id}
            className="h-[170px] w-[min(80vw,22rem)] shrink-0 snap-center"
          >
            <MapEventPreview event={event} />
          </div>
        ))}
      </div>
    </div>
  );
}

"use client";

import { useId, useState } from "react";
import { Icon } from "~/components/ui/Icon";
import type { CityPlace } from "~/lib/app-api/types/places";
import { cityButtonLabel, effectiveSelection } from "../logic/feed-location";
import { FeedLocationSheet } from "./FeedLocationSheet";
import { useFeedLocation } from "./FeedLocationProvider";

/**
 * Where the feeds are looking, and the way to change it (iOS `CustomNavBar.locationButton`). It is
 * the home page's heading, as the city is iOS's: the label names the city, or says "Locating…",
 * "Near you" or — with no city anywhere — "Choose a city".
 */
export function FeedLocationButton({ profileCity }: { profileCity: CityPlace | null }) {
  const [open, setOpen] = useState(false);
  const { saved, currentPlace, locating, fix } = useFeedLocation();
  const hintId = useId();

  const selection = effectiveSelection(saved, profileCity);
  const { text, hasCity } = cityButtonLabel({
    selection,
    currentPlace,
    locating,
    fix,
    fallback: profileCity,
  });

  return (
    <>
      <h1 className="min-w-0 px-1">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-label={`Location, ${text}`}
          aria-describedby={hintId}
          className="flex min-h-11 min-w-0 items-center gap-1.5 rounded-xl px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <span
            className={`truncate text-lg font-bold md:text-base md:font-semibold ${hasCity ? "text-fg" : "text-fg-muted"}`}
          >
            {text}
          </span>
          <Icon name="chevron-down" className="h-3.5 w-3.5 shrink-0 text-fg-muted" strokeWidth={2.5} />
        </button>
      </h1>
      <span id={hintId} className="sr-only">
        Choose where to see events and clubs
      </span>
      {open && <FeedLocationSheet profileCity={profileCity} onClose={() => setOpen(false)} />}
    </>
  );
}

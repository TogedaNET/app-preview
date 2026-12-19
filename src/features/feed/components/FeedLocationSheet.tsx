"use client";

import { Icon, type IconName } from "~/components/ui/Icon";
import { TINT_DISC, type Tint } from "~/components/ui/tint";
import { INPUT_CLASSES } from "~/components/ui/Field";
import { Sheet } from "~/components/ui/Sheet";
import { PlaceSearch } from "~/features/places/components/PlaceSearch";
import { isSameCity, placeTitle } from "~/features/places/logic/place";
import type { CityPlace, ResolvedPlace } from "~/lib/app-api/types/places";
import {
  effectiveSelection,
  feedCentre,
  isSomewhere,
  pickedPlace,
} from "../logic/feed-location";
import { useFeedLocation } from "./FeedLocationProvider";
import { LocationOffBubble } from "./LocationOffBubble";

/**
 * Where the feeds look (iOS `LocationSearchSheet`, picker mode): the person's own position, the city
 * on their profile, the cities they picked before, and a search for any other. A pick applies at
 * once and closes the sheet, as iOS's picker does.
 *
 * The search is 1.4's shared field in cities mode, which brings its own list, keyboard handling and
 * every status line with it; iOS replaces the rows with its results, the field covers them (D8).
 */
export function FeedLocationSheet({
  profileCity,
  onClose,
}: {
  /** The city on the person's profile, which is where the feeds start (SPEC D2). */
  profileCity: CityPlace | null;
  onClose: () => void;
}) {
  const {
    saved,
    recents,
    fix,
    currentPlace,
    locating,
    access,
    select,
    chooseCurrentLocation,
    removeRecent,
    clearRecents,
  } = useFeedLocation();

  const selection = effectiveSelection(saved, profileCity);
  const chosen = pickedPlace(selection);
  const profile = profileCity && isSomewhere(profileCity) ? profileCity : null;
  // The profile city has its own row above; the same city twice reads as a bug (SPEC D6).
  const otherRecents = recents.filter((place) => !profile || !isSameCity(place, profile));

  const pickCity = (place: CityPlace) => {
    select({ kind: "place", place });
    onClose();
  };

  const picked = (place: ResolvedPlace) =>
    pickCity({
      // `resolveCity` refuses a place with no city, so the fallback is only ever belt and braces.
      city: place.city || place.name,
      country: place.country,
      latitude: place.latitude,
      longitude: place.longitude,
    });

  async function pickCurrent() {
    const got = await chooseCurrentLocation();
    // A refusal turns `access` to "off", so the row below becomes the bubble.
    if (got) onClose();
  }

  // iOS :198-203. "Locating…" only while something is really in flight: a browser that has never
  // been asked is not locating, so the row invites the press instead.
  const currentSubtitle = currentPlace
    ? placeTitle(currentPlace)
    : locating
      ? "Locating…"
      : "Events and clubs around you";

  return (
    <Sheet title="Location" onClose={onClose} busy={locating}>
      <div className="flex flex-col gap-1">
        <label htmlFor="feed-location-city" className="sr-only">
          Search for a city or town
        </label>
        <PlaceSearch
          mode="cities"
          bias={feedCentre(selection, fix, profile) ?? undefined}
          onPick={picked}
          placeholder="Search for a city or town"
          inputId="feed-location-city"
          focusOnOpen={profile === null}
          inputClassName={`${INPUT_CLASSES} border-hairline focus:border-fg/30`}
        />

        <div className="mt-3 flex flex-col">
          {access === "off" ? (
            <LocationOffBubble message="Turn it on to see events around where you are right now." />
          ) : (
            <PlaceRow
              icon="map-pin"
              tint="blue"
              title="Current location"
              subtitle={currentSubtitle}
              selected={selection.kind === "current"}
              onSelect={() => void pickCurrent()}
            />
          )}

          {profile && (
            <PlaceRow
              icon="home"
              title={placeTitle(profile)}
              subtitle="From your profile"
              selected={chosen !== null && isSameCity(chosen, profile)}
              onSelect={() => pickCity(profile)}
            />
          )}
        </div>

        {otherRecents.length > 0 && (
          <>
            <div className="mt-6 mb-1 flex items-center justify-between px-1 text-xs font-semibold text-fg-muted">
              <h3>Recent</h3>
              <button
                type="button"
                onClick={clearRecents}
                aria-label="Clear recent locations"
                className="rounded-md px-1 py-0.5 font-semibold text-fg-muted hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                Clear
              </button>
            </div>
            <ul className="flex flex-col">
              {otherRecents.map((place, index) => {
                const isChosen = chosen !== null && isSameCity(chosen, place);
                return (
                  <li
                    key={`${place.city}-${place.country}`}
                    className={index < otherRecents.length - 1 ? "border-b border-hairline" : ""}
                  >
                    <PlaceRow
                      icon="clock"
                      title={place.city}
                      subtitle={place.country}
                      selected={isChosen}
                      onSelect={() => pickCity(place)}
                      // The chosen city shows its checkmark in that slot instead (iOS :234-253).
                      onRemove={isChosen ? undefined : () => removeRecent(place)}
                      removeLabel={`Remove ${place.city}`}
                    />
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </Sheet>
  );
}

/** One row: a round icon, the name, a second line, and either a checkmark or a × in the last slot. */
function PlaceRow({
  icon,
  tint = "stone",
  title,
  subtitle,
  selected,
  onSelect,
  onRemove,
  removeLabel,
}: {
  icon: IconName;
  tint?: Tint;
  title: string;
  subtitle: string;
  selected: boolean;
  onSelect: () => void;
  onRemove?: () => void;
  removeLabel?: string;
}) {
  return (
    <div className="relative">
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        className="flex min-h-15 w-full items-center gap-3 rounded-xl py-2 pr-12 pl-1 text-left transition-colors hover:bg-fill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
      >
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${TINT_DISC[tint]}`}>
          <Icon name={icon} className="h-4.5 w-4.5" strokeWidth={1.75} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-fg">{title}</span>
          {subtitle && <span className="mt-0.5 block truncate text-xs text-fg-muted">{subtitle}</span>}
        </span>
        {selected && <Icon name="check" className="absolute right-3.5 h-4.5 w-4.5 text-fg" strokeWidth={2.5} />}
      </button>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={removeLabel}
          className="absolute top-1/2 right-0 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-fg-faint transition-colors hover:bg-fill-strong hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <Icon name="x-mark" className="h-4 w-4" strokeWidth={2} />
        </button>
      )}
    </div>
  );
}

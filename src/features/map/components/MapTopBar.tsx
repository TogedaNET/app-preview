"use client";

import { TopBar } from "~/components/layout/TopBar";
import { PlaceSearch } from "~/features/places/components/PlaceSearch";
import type { ResolvedPlace } from "~/lib/app-api/types/places";
import type { Point } from "../logic/tiles";

/**
 * The bar above the map (iOS `MapNavBar`): the place search, and the page's heading where there is
 * room for it. iOS's filter button is commented out there, so there is none here either.
 */
export function MapTopBar({ bias, onPick }: { bias: Point | undefined; onPick: (place: ResolvedPlace) => void }) {
  return (
    <TopBar
      leading={
        <>
          <h1 className="sr-only md:not-sr-only md:px-1 md:text-base md:font-semibold md:text-fg">Map</h1>
          <div className="min-w-0 flex-1 px-1">
            <label htmlFor="map-place" className="sr-only">
              Search for a place
            </label>
            <PlaceSearch
              mode="places"
              bias={bias}
              onPick={onPick}
              placeholder="Search for a place"
              inputId="map-place"
              inputClassName="h-9 w-full rounded-xl border border-hairline bg-fill px-3 text-sm text-fg placeholder:text-fg-faint focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            />
          </div>
        </>
      }
    />
  );
}

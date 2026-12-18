// The map's own read: the events inside one region (ticket 2.7). Safe for client components.
// Its own domain rather than events.ts, because the map's region search is nothing the event page does.
import { call } from "./core";
import type { MapEventsResponse } from "./types/map";

/** A region the endpoint takes: a centre and a span in degrees, both axes. */
export type MapRegion = {
  latitude: number;
  longitude: number;
  latitudeSpan: number;
  longitudeSpan: number;
};

export const mapApi = {
  /** One page of the events inside a region. `signal` aborts what a newer camera settle replaced. */
  events: (
    { region, page, size }: { region: MapRegion; page: number; size: number },
    signal?: AbortSignal,
  ) =>
    call<MapEventsResponse>(
      `/api/map/events?lat=${region.latitude}&lon=${region.longitude}` +
        `&latSpan=${region.latitudeSpan}&lonSpan=${region.longitudeSpan}&page=${page}&size=${size}`,
      { signal },
    ),
};

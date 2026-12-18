// Which events a preview surface shows and in what order, ported from iOS `openCarousel` and
// `isInVisibleRegion` (MapViewModel.swift:411-435).
import { haversineMeters } from "~/features/event-join/logic/arrival";
import type { MapRegion } from "~/lib/app-api/map";
import type { MapEvent } from "~/lib/app-api/types/map";

/** Inside the camera's own box. Longitude is measured the short way round (iOS's `dLon` fix-up). */
export function isInVisibleRegion(point: { latitude: number; longitude: number }, region: MapRegion): boolean {
  let dLon = Math.abs(point.longitude - region.longitude);
  if (dLon > 180) dLon = 360 - dLon;
  return (
    Math.abs(point.latitude - region.latitude) <= region.latitudeSpan / 2 && dLon <= region.longitudeSpan / 2
  );
}

/** By distance from a point, equal distances broken by ascending id — iOS's comparator. */
function byDistanceFrom(from: { latitude: number; longitude: number }) {
  return (a: MapEvent, b: MapEvent) => {
    const da = haversineMeters(a.latitude, a.longitude, from.latitude, from.longitude);
    const db = haversineMeters(b.latitude, b.longitude, from.latitude, from.longitude);
    return da === db ? a.id.localeCompare(b.id) : da - db;
  };
}

/**
 * The phone carousel's cards: the tapped event, then every other event on screen by distance from
 * it. The caller freezes this while the carousel is open, so a background fetch never reshuffles
 * the cards (iOS `openCarousel`).
 */
export function carouselOrder(anchor: MapEvent, events: readonly MapEvent[], region: MapRegion): MapEvent[] {
  const others = events
    .filter((event) => event.id !== anchor.id && isInVisibleRegion(event, region))
    .sort(byDistanceFrom(anchor));
  return [anchor, ...others];
}

/**
 * The desktop side list: the events on screen, nearest the middle of the map first. iOS has no
 * desktop, so the ordering is this port's own — the same comparator the carousel uses, measured
 * from the camera's centre instead of from a tapped pin.
 */
export function listOrder(events: readonly MapEvent[], region: MapRegion): MapEvent[] {
  return events
    .filter((event) => isInVisibleRegion(event, region))
    .sort(byDistanceFrom({ latitude: region.latitude, longitude: region.longitude }));
}

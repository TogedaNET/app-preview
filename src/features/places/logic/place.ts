// A picked place, ported from iOS `FeedPlace` (Components/FeedLocation/FeedLocationStore.swift)
// and `Place` (Models/Location.swift). Pure: no Google and no fetch.
import type { BaseLocation } from "~/lib/api/types";
import type { CityPlace, ResolvedPlace } from "~/lib/app-api/types/places";

/** A point on the globe. */
export type Point = { latitude: number; longitude: number };

/** The bias Google ranks by: a rectangle from its south-west to its north-east corner. */
export type PlaceBias = { low: Point; high: Point };

/** "Sofia, Bulgaria", or just the city when the country is unknown — `FeedPlace.title`. */
export function placeTitle(place: { city: string; country: string }): string {
  return place.country ? `${place.city}, ${place.country}` : place.city;
}

/** The same city when city and country match, ignoring case — `FeedPlace.isSameCity`. */
export function isSameCity(a: CityPlace, b: CityPlace): boolean {
  const same = (x: string, y: string) => x.toLocaleLowerCase() === y.toLocaleLowerCase();
  return same(a.city, b.city) && same(a.country, b.country);
}

/** A location the backend sent (a profile's city) as a city place — `FeedPlace.init(BaseLocation)`. */
export function cityPlaceFromLocation(location: BaseLocation): CityPlace {
  return {
    city: location.city ?? location.name,
    country: location.country ?? "",
    latitude: location.latitude,
    longitude: location.longitude,
  };
}

/**
 * A picked place as the backend's location. A city carries no address at all — iOS sends
 * `address: returnedPlace.street`, which is nil for a city — so the field is left out rather than
 * sent empty. `satisfies` checks the shape against the spec without widening its optional fields.
 */
export function toBaseLocation(place: ResolvedPlace) {
  const { name, address, city, state, country, latitude, longitude } = place;
  return (
    address
      ? { name, address, city, state, country, latitude, longitude }
      : { name, city, state, country, latitude, longitude }
  ) satisfies BaseLocation;
}

/** Half of iOS's 1,000 km search region (`MKCoordinateRegion(latitudinalMeters: 1_000_000)`). */
const HALF_SPAN_KM = 500;
/** One degree of latitude, anywhere. */
const KM_PER_DEGREE = 111.32;

const clampLatitude = (value: number) => Math.min(90, Math.max(-90, value));
/** Past ±180 a longitude continues on the other side of the date line. */
const wrapLongitude = (value: number) => ((((value + 180) % 360) + 360) % 360) - 180;

/**
 * The region Google ranks within: 1,000 km across, centred on `point`, as iOS's region is. A bias
 * only ranks — places outside it are still offered. A rectangle, not a circle: Google caps a bias
 * circle at 50 km.
 */
export function biasRectangle(point: Point): PlaceBias {
  const latitudeSpan = HALF_SPAN_KM / KM_PER_DEGREE;
  // Towards the poles a degree of longitude is shorter, so the same distance spans more of them.
  const shrink = Math.cos((point.latitude * Math.PI) / 180);
  const longitudeSpan = shrink <= 0 ? 180 : Math.min(180, latitudeSpan / shrink);
  // Once the span reaches half the globe the rectangle is every longitude; wrapping would collapse it.
  const [low, high] =
    longitudeSpan >= 180
      ? [-180, 180]
      : [wrapLongitude(point.longitude - longitudeSpan), wrapLongitude(point.longitude + longitudeSpan)];
  return {
    low: { latitude: clampLatitude(point.latitude - latitudeSpan), longitude: low },
    high: { latitude: clampLatitude(point.latitude + latitudeSpan), longitude: high },
  };
}

// Google's answers, parsed before anything is read from them, and mapped to our own shapes.
// Pure: no fetch and no key — `../server/google.ts` makes the calls. Google's JSON is untrusted
// input (web-rules §7), so every shape goes through zod and a missing field refuses the place
// rather than becoming an empty string.
import { z } from "zod";
import type { CityPlace, PlaceSuggestion, ResolvedPlace } from "~/lib/app-api/types/places";
import type { Point } from "./place";

const text = z.object({ text: z.string() });

/** `places:autocomplete`. A suggestion may instead be a query prediction, which has no place. */
const autocompleteSchema = z.object({
  suggestions: z
    .array(
      z.object({
        placePrediction: z
          .object({
            placeId: z.string().min(1),
            text: text.optional(),
            structuredFormat: z
              .object({ mainText: text, secondaryText: text.optional() })
              .optional(),
          })
          .optional(),
      }),
    )
    .optional(),
});

const addressComponents = z.array(z.object({ longText: z.string().optional(), types: z.array(z.string()) }));

/** `GET v1/places/{id}` with our field mask. Without a point a place is no use to us. */
const placeSchema = z.object({
  id: z.string().min(1),
  displayName: text.optional(),
  formattedAddress: z.string().optional(),
  location: z.object({ latitude: z.number(), longitude: z.number() }),
  addressComponents: addressComponents.optional(),
});

/** The Geocoding API's reverse answer, which still uses the older snake-case shape. */
const geocodeSchema = z.object({
  status: z.string(),
  results: z
    .array(z.object({ address_components: z.array(z.object({ long_name: z.string(), types: z.array(z.string()) })) }))
    .optional(),
});

export type GooglePlace = z.infer<typeof placeSchema>;

/** Google's suggestions as rows, or `null` when the JSON isn't the shape Google documents. */
export function parseSuggestions(json: unknown): PlaceSuggestion[] | null {
  const parsed = autocompleteSchema.safeParse(json);
  if (!parsed.success) return null;
  const rows: PlaceSuggestion[] = [];
  for (const { placePrediction } of parsed.data.suggestions ?? []) {
    if (!placePrediction) continue;
    const main = placePrediction.structuredFormat?.mainText.text ?? placePrediction.text?.text;
    if (!main) continue;
    rows.push({
      id: placePrediction.placeId,
      main,
      secondary: placePrediction.structuredFormat?.secondaryText?.text ?? "",
    });
  }
  return rows;
}

/** One place, or `null` when the JSON isn't the shape Google documents. */
export function parsePlace(json: unknown): GooglePlace | null {
  const parsed = placeSchema.safeParse(json);
  return parsed.success ? parsed.data : null;
}

/** An address component's name, or undefined when the place has none of that type. */
function component(place: GooglePlace, type: string): string | undefined {
  return place.addressComponents?.find((c) => c.types.includes(type))?.longText;
}

/** The first of these with something in it, or "". Google sends both absent and empty fields. */
function firstNonEmpty(...values: Array<string | undefined>): string {
  return values.find((value) => value) ?? "";
}

const has = (place: GooglePlace, type: string) =>
  place.addressComponents?.some((c) => c.types.includes(type)) ?? false;

/**
 * The place's city: iOS's `placemark.locality ?? item.name`, with Google's own city-ish types in
 * between (`LocationSearchViewModel.swift:93`, `FeedLocationStore.swift:41`).
 */
export function cityOf(place: GooglePlace): string {
  return firstNonEmpty(cityComponent(place), place.displayName?.text);
}

/** The city Google named, or "" when it named none. A venue has no other city (iOS `Place.city`). */
function cityComponent(place: GooglePlace): string {
  return firstNonEmpty(
    component(place, "locality"),
    component(place, "postal_town"),
    component(place, "administrative_area_level_3"),
  );
}

/** A place carrying a house number or a street is an address, not a city — iOS drops those. */
export function isStreetLevel(place: GooglePlace): boolean {
  return has(place, "street_number") || has(place, "route");
}

/**
 * A city or town as the profile and the feed want it: `name` is "City, Country" and there is no
 * address, which is what iOS sends (`LocationPickerViewModel.swift:186`,
 * `RegistrationViewModel.swift:35-42`). `null` when the place isn't a city at all.
 */
export function resolveCity(place: GooglePlace): ResolvedPlace | null {
  const city = cityOf(place);
  if (!city || isStreetLevel(place)) return null;
  const country = firstNonEmpty(component(place, "country"));
  return {
    name: country ? `${city}, ${country}` : city,
    city,
    state: firstNonEmpty(component(place, "administrative_area_level_1")),
    country,
    latitude: place.location.latitude,
    longitude: place.location.longitude,
  };
}

/**
 * A venue or address: the display name, with the house number and street as the address —
 * `Place.name` and `Place.street` (`Models/Location.swift:36-52`). `null` when Google sent neither
 * a name nor an address to show.
 */
export function resolveVenue(place: GooglePlace): ResolvedPlace | null {
  const name = firstNonEmpty(place.displayName?.text, place.formattedAddress);
  if (!name) return null;
  const street = [component(place, "street_number"), component(place, "route")].filter(Boolean).join(" ");
  return {
    name,
    ...(street ? { address: street } : {}),
    // Not cityOf: a venue with no city keeps none, rather than taking its own name as one.
    city: cityComponent(place),
    state: firstNonEmpty(component(place, "administrative_area_level_1")),
    country: firstNonEmpty(component(place, "country")),
    latitude: place.location.latitude,
    longitude: place.location.longitude,
  };
}

/** A reverse lookup: the city, `null` for a point Google knows no city at, or a failure. */
export type ReverseLookup = { ok: true; place: CityPlace | null } | { ok: false };

/**
 * The city at a point, keeping the point it was asked about rather than the city's middle —
 * `FeedPlace.named(at:using:)`. The Geocoding API answers 200 even when it refuses, so its own
 * `status` is what tells "nothing there" (`ZERO_RESULTS`) from a refused key or a spent quota.
 */
export function cityAtPoint(json: unknown, point: Point): ReverseLookup {
  const parsed = geocodeSchema.safeParse(json);
  if (!parsed.success) return { ok: false };
  if (parsed.data.status !== "OK" && parsed.data.status !== "ZERO_RESULTS") {
    console.error(`[places] reverse refused by Google: ${parsed.data.status}`);
    return { ok: false };
  }
  for (const result of parsed.data.results ?? []) {
    const name = (type: string) => result.address_components.find((c) => c.types.includes(type))?.long_name;
    // iOS: locality ?? administrativeArea, with Google's narrower city types tried first.
    const city = firstNonEmpty(
      name("locality"),
      name("postal_town"),
      name("administrative_area_level_3"),
      name("administrative_area_level_1"),
    );
    if (city) {
      const place = { city, country: firstNonEmpty(name("country")), ...point };
      return { ok: true, place };
    }
  }
  return { ok: true, place: null };
}

/** A span of a suggestion's text to show in bold. */
export type HighlightRange = { start: number; end: number };

/**
 * Lowercased without changing any character's length, so an offset into the result is an offset
 * into the original. `toLowerCase()` alone can grow a character (Turkish İ) and shift every
 * following index.
 */
function fold(value: string): string {
  return Array.from(value)
    .map((char) => {
      const lower = char.toLowerCase();
      return lower.length === char.length ? lower : char;
    })
    .join("");
}

/**
 * Which characters of `text` the query matched, so the row can bold them. Computed here rather than
 * taken from Google's `matches`, whose offsets are byte offsets — they would bold the wrong
 * characters in a Cyrillic name, and this app has Bulgarian users. iOS gets the same ranges from
 * MapKit (`CompletionRow.highlightedTitle`).
 */
export function highlightRanges(text: string, query: string): HighlightRange[] {
  const haystack = fold(text);
  const words = fold(query).trim().split(/\s+/).filter(Boolean);
  const found: HighlightRange[] = [];
  for (const word of words) {
    const at = haystack.indexOf(word);
    if (at >= 0) found.push({ start: at, end: at + word.length });
  }
  found.sort((a, b) => a.start - b.start);
  // Overlapping or touching spans become one, so the row renders each character once.
  return found.reduce<HighlightRange[]>((merged, range) => {
    const last = merged[merged.length - 1];
    if (last && range.start <= last.end) last.end = Math.max(last.end, range.end);
    else merged.push({ ...range });
    return merged;
  }, []);
}

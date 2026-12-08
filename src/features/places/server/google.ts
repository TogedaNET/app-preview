import "server-only";
// The only place that talks to Google: Places Autocomplete (New), Place Details (New) and the
// Geocoding API. The key is read here and nowhere else, so it can never reach a browser bundle
// (ticket 1.4 moved these lookups off the browser for exactly that reason). Google's JSON is
// untrusted input: `../logic/google.ts` parses it before anything is read from it.
import { NextResponse } from "next/server";
import { env } from "~/env.js";
import type { ErrorResponse } from "~/lib/app-api/types/common";
import type { CityPlace, PlaceSearchMode, PlaceSuggestion, ResolvedPlace } from "~/lib/app-api/types/places";
import { cityAtPoint, parsePlace, parseSuggestions, resolveCity, resolveVenue } from "../logic/google";
import { PLACE_ERROR_CODES } from "../logic/search-status";
import { biasRectangle, type Point } from "../logic/place";

const AUTOCOMPLETE_URL = "https://places.googleapis.com/v1/places:autocomplete";
const PLACE_DETAILS_URL = "https://places.googleapis.com/v1/places";
const GEOCODE_URL = "https://maps.googleapis.com/maps/api/geocode/json";
/** Only the fields `logic/google.ts` reads. Google bills Place Details by which fields are asked for. */
const PLACE_FIELDS = "id,displayName,formattedAddress,location,addressComponents";
/** A lookup the person is waiting for: slow is a failure, not a hang. */
const TIMEOUT_MS = 6_000;

/** Why a lookup gave nothing. The route turns each into its own status; the field into its own words. */
export type LookupFailure = "unavailable" | "failed" | "notFound" | "notACity";

export type Lookup<T> = { ok: true; data: T } | { ok: false; reason: LookupFailure };

const failed = (reason: LookupFailure): { ok: false; reason: LookupFailure } => ({ ok: false, reason });

/**
 * One call to Google: its JSON, or null when it refused, timed out or answered 404. Never logs the
 * URL, which carries the key on the Geocoding API (its only way of taking one).
 */
async function callGoogle(
  name: string,
  url: string,
  init: RequestInit,
): Promise<{ json: unknown } | { status: number }> {
  try {
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
    if (!res.ok) {
      console.error(`[places] ${name} refused by Google: ${res.status}`);
      return { status: res.status };
    }
    return { json: await res.json() };
  } catch (err) {
    console.error(`[places] ${name} failed: ${err instanceof Error ? err.name : "unknown error"}`);
    return { status: 0 };
  }
}

/** Said once per process, not once per keystroke. */
let saidNoKey = false;

/** The key, or null when the deployment has none: every lookup then answers "unavailable". */
function apiKey(): string | null {
  const key = env.GOOGLE_MAPS_SERVER_KEY;
  if (!key) {
    if (!saidNoKey) {
      saidNoKey = true;
      console.error("[places] GOOGLE_MAPS_SERVER_KEY is not set: place lookups are off");
    }
    return null;
  }
  return key;
}

/** The suggestion rows for what the person has typed. An empty list means no match, not a failure. */
export async function suggestPlaces({
  query,
  mode,
  bias,
  sessionToken,
}: {
  query: string;
  mode: PlaceSearchMode;
  bias?: Point;
  sessionToken?: string;
}): Promise<Lookup<PlaceSuggestion[]>> {
  const key = apiKey();
  if (!key) return failed("unavailable");
  const answer = await callGoogle("suggest", AUTOCOMPLETE_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key },
    body: JSON.stringify({
      input: query,
      // iOS filters the completer to localities (MKAddressFilter(including: .locality)).
      ...(mode === "cities" ? { includedPrimaryTypes: ["(cities)"] } : {}),
      ...(bias ? { locationBias: { rectangle: biasRectangle(bias) } } : {}),
      languageCode: "en",
      ...(sessionToken ? { sessionToken } : {}),
    }),
  });
  if (!("json" in answer)) return failed("failed");
  const suggestions = parseSuggestions(answer.json);
  if (!suggestions) return failed("failed");
  // Google's default page is five, which is also what iOS's sheet shows at a glance.
  return { ok: true, data: suggestions.slice(0, 5) };
}

/** The place behind a suggestion, mapped as iOS maps it. */
export async function resolvePlace({
  id,
  mode,
  sessionToken,
}: {
  id: string;
  mode: PlaceSearchMode;
  sessionToken?: string;
}): Promise<Lookup<ResolvedPlace>> {
  const key = apiKey();
  if (!key) return failed("unavailable");
  const query = new URLSearchParams({ languageCode: "en", ...(sessionToken ? { sessionToken } : {}) });
  const answer = await callGoogle("resolve", `${PLACE_DETAILS_URL}/${encodeURIComponent(id)}?${query}`, {
    headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": PLACE_FIELDS },
  });
  if (!("json" in answer)) return failed(answer.status === 404 ? "notFound" : "failed");
  const place = parsePlace(answer.json);
  if (!place) return failed("failed");
  const resolved = mode === "cities" ? resolveCity(place) : resolveVenue(place);
  if (!resolved) return failed(mode === "cities" ? "notACity" : "notFound");
  return { ok: true, data: resolved };
}

/**
 * The city at a point, or null when Google knows none there. A refusal from Google is a failure,
 * not an empty answer, so the field says so instead of silently showing no city.
 */
export async function reverseGeocode(point: Point): Promise<Lookup<CityPlace | null>> {
  const key = apiKey();
  if (!key) return failed("unavailable");
  // The Geocoding API takes its key only in the query, so this URL is never logged or forwarded.
  const query = new URLSearchParams({
    latlng: `${point.latitude},${point.longitude}`,
    language: "en",
    key,
  });
  const answer = await callGoogle("reverse", `${GEOCODE_URL}?${query}`, {});
  if (!("json" in answer)) return failed("failed");
  const lookup = cityAtPoint(answer.json, point);
  if (!lookup.ok) return failed("failed");
  return { ok: true, data: lookup.place };
}

/**
 * A failed lookup as its answer: the status and code the field branches on (never message text).
 * The messages are never read by `PlaceSearch`, which has iOS's words for each code.
 */
export function lookupFailure(reason: LookupFailure, fallback: string): NextResponse<ErrorResponse> {
  switch (reason) {
    case "unavailable":
      return NextResponse.json<ErrorResponse>(
        { error: fallback, code: PLACE_ERROR_CODES.unavailable },
        { status: 503 },
      );
    case "notFound":
      return NextResponse.json<ErrorResponse>(
        { error: "Couldn't open that place. Please try again.", code: PLACE_ERROR_CODES.notFound },
        { status: 404 },
      );
    case "notACity":
      return NextResponse.json<ErrorResponse>(
        { error: "Choose a city or town.", code: PLACE_ERROR_CODES.notACity },
        { status: 422 },
      );
    case "failed":
      return NextResponse.json<ErrorResponse>({ error: fallback }, { status: 502 });
  }
}

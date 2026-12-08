// What the /api/places routes accept in their query. Nothing reaches Google unchecked (ticket 1.4).
import { z } from "zod";
import type { PlaceSearchMode } from "~/lib/app-api/types/places";

/**
 * A coordinate from the query string. `?lat=` is no latitude: plain coercion reads an empty string
 * as 0, which is a real point in the Gulf of Guinea, so it has to be refused before that.
 */
const coordinate = (limit: number) =>
  z.preprocess((value) => (value === "" ? undefined : value), z.coerce.number().min(-limit).max(limit));

const latitude = coordinate(90);
const longitude = coordinate(180);
const mode = z.enum(["cities", "places"]) satisfies z.ZodType<PlaceSearchMode>;
/** Groups a query's keystrokes and the resolve that follows into one billed Google session. */
const sessionToken = z.string().uuid().optional();

export const placeSuggestQuerySchema = z
  .object({
    q: z.string().trim().min(1, "Type a place to search for").max(200),
    mode,
    sessionToken,
    lat: latitude.optional(),
    lon: longitude.optional(),
  })
  .refine((v) => (v.lat === undefined) === (v.lon === undefined), "Give both lat and lon, or neither");

export const placeResolveQuerySchema = z.object({
  // Google's place ids are short, but their length isn't documented as fixed.
  id: z.string().trim().min(1).max(300),
  mode,
  sessionToken,
});

export const placeReverseQuerySchema = z.object({ lat: latitude, lon: longitude });

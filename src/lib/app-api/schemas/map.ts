// What /api/map/events accepts in its query. A region is bounded before it reaches the backend.
import { z } from "zod";

/**
 * A coordinate from the query string. `?lat=` is no latitude: plain coercion reads an empty string
 * as 0, which is a real point in the Gulf of Guinea, so it has to be refused before that (1.4).
 */
const coordinate = (limit: number) =>
  z.preprocess((value) => (value === "" ? undefined : value), z.coerce.number().min(-limit).max(limit));

/** A span in degrees. 360 is the whole world; 0 would be a point, which returns nothing. */
const span = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.coerce.number().gt(0).max(360),
);

export const mapEventsQuerySchema = z.object({
  lat: coordinate(90),
  lon: coordinate(180),
  latSpan: span,
  lonSpan: span,
  // The client asks for at most 3 pages a tile; the ceiling only keeps a hand-made URL bounded.
  page: z.coerce.number().int().min(0).max(50),
  // 30 for a grid tile, 50 for a country-wide region (SPEC rule 14).
  size: z.coerce.number().int().min(1).max(50),
});

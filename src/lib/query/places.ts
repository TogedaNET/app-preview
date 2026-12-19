// The place lookups the browser makes through our own routes (ticket 1.4). Only the reverse lookup
// is a query: the search field owns its own requests, because a keystroke is not a key.
import { queryOptions } from "@tanstack/react-query";
import { unwrap } from "~/lib/app-api/errors";
import { placesApi } from "~/lib/app-api/places";
import { placeKeys } from "./keys";

type Point = { latitude: number; longitude: number };

/**
 * The city at a point, for naming a position the person asked us to use (iOS `FeedPlace.named(at:)`).
 * `null` is a point Google knows nothing about; without `GOOGLE_MAPS_SERVER_KEY` the route answers
 * 503 and this throws, which the caller shows as "Near you".
 *
 * A fix is only looked up once: the same point is the same answer, so it never goes stale.
 */
export const cityAtQuery = (point: Point | null) =>
  queryOptions({
    queryKey: placeKeys.city(point),
    queryFn: async ({ signal }) => {
      if (!point) return null;
      return unwrap(await placesApi.reverse(point, signal)).place;
    },
    enabled: point !== null,
    staleTime: Infinity,
    retry: false,
  });

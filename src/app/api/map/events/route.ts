import { NextResponse } from "next/server";
import { toMapEvent } from "~/features/map/logic/map-event";
import { mapEventsQuerySchema } from "~/lib/app-api/schemas/map";
import type { MapEventsResponse } from "~/lib/app-api/types/map";
import { defineRoute } from "~/lib/http/defineRoute";

/**
 * The events inside one map region (ticket 2.7). The map asks for a grid tile at a time and
 * remembers what it has, so free panning stays a small, bounded number of calls: at most four tiles
 * × three pages after a camera settle, and nothing at all for a region seen in the last 180 s.
 *
 * A region is not a permission — the backend decides what is visible inside it. Each row is shaped
 * down to the pin and the preview card, with an ask-to-join event's pin coarsened (`toMapEvent`).
 */
export const GET = defineRoute({
  rateLimit: { key: "map:events", perMinute: 90 },
  auth: "user",
  query: mapEventsQuerySchema,
  async handler({ api, query }) {
    const page = await api.posts.findPostsInVisibleRegion({
      regionCenterLatitude: query.lat,
      regionCenterLongitude: query.lon,
      regionSpanLatitudeDelta: query.latSpan,
      regionSpanLongitudeDelta: query.lonSpan,
      pageNumber: query.page,
      pageSize: query.size,
    });

    return NextResponse.json<MapEventsResponse>({
      events: page.data.map(toMapEvent),
      lastPage: page.lastPage,
    });
  },
  // Nothing the backend says about a region search is written for this person.
  errors: { fallback: "Couldn't load events here", forwardMessage: false },
});

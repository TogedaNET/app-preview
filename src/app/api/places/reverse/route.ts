import { NextResponse } from "next/server";
import { lookupFailure, reverseGeocode } from "~/features/places/server/google";
import { placeReverseQuerySchema } from "~/lib/app-api/schemas/places";
import type { PlaceReverseResponse } from "~/lib/app-api/types/places";
import { defineRoute } from "~/lib/http/defineRoute";

const FALLBACK = "Couldn't look up that location.";

// The city at a point. Its callers (the feed's "Current location" row, the map picker's pin) arrive
// with tickets 2.2 and 5.2; a point Google knows nothing about answers { place: null }.
export const GET = defineRoute({
  rateLimit: { key: "places:reverse", perMinute: 20 },
  auth: "none",
  query: placeReverseQuerySchema,
  async handler({ query }) {
    const lookup = await reverseGeocode({ latitude: query.lat, longitude: query.lon });
    if (!lookup.ok) return lookupFailure(lookup.reason, FALLBACK);
    return NextResponse.json<PlaceReverseResponse>({ place: lookup.data });
  },
  errors: { fallback: FALLBACK, forwardMessage: false },
});

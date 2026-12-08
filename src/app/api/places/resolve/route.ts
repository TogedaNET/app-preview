import { NextResponse } from "next/server";
import { lookupFailure, resolvePlace } from "~/features/places/server/google";
import { placeResolveQuerySchema } from "~/lib/app-api/schemas/places";
import type { PlaceResolveResponse } from "~/lib/app-api/types/places";
import { defineRoute } from "~/lib/http/defineRoute";

const FALLBACK = "Couldn't open that place. Please try again.";

// The place behind a picked suggestion. The id is Google's and opaque: a forged one answers 404.
export const GET = defineRoute({
  // One pick per search, and a person picks once or twice.
  rateLimit: { key: "places:resolve", perMinute: 20 },
  auth: "none",
  query: placeResolveQuerySchema,
  async handler({ query }) {
    const lookup = await resolvePlace(query);
    if (!lookup.ok) return lookupFailure(lookup.reason, FALLBACK);
    return NextResponse.json<PlaceResolveResponse>({ place: lookup.data });
  },
  errors: { fallback: FALLBACK, forwardMessage: false },
});

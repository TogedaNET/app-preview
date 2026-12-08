import { NextResponse } from "next/server";
import { lookupFailure, suggestPlaces } from "~/features/places/server/google";
import { placeSuggestQuerySchema } from "~/lib/app-api/schemas/places";
import type { PlaceSuggestionsResponse } from "~/lib/app-api/types/places";
import { defineRoute } from "~/lib/http/defineRoute";

const FALLBACK = "Couldn't search right now.";

// The suggestion rows as the person types. Signed out too: registration is where the city is picked.
export const GET = defineRoute({
  // One city takes three to six searches after the 300 ms debounce; the rest is room for a shared IP.
  rateLimit: { key: "places:suggest", perMinute: 60 },
  auth: "none",
  query: placeSuggestQuerySchema,
  async handler({ query }) {
    const bias = query.lat !== undefined && query.lon !== undefined ? { latitude: query.lat, longitude: query.lon } : undefined;
    const lookup = await suggestPlaces({
      query: query.q,
      mode: query.mode,
      bias,
      sessionToken: query.sessionToken,
    });
    if (!lookup.ok) return lookupFailure(lookup.reason, FALLBACK);
    return NextResponse.json<PlaceSuggestionsResponse>({ suggestions: lookup.data });
  },
  // Nothing Google says is written for this person, and no backend is involved.
  errors: { fallback: FALLBACK, forwardMessage: false },
});

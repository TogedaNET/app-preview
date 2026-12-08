// City and place lookups, which run on our server so Google's key stays there (ticket 1.4).
// One function per route; safe for client components.
import { call, q } from "./core";
import type {
  PlaceResolveResponse,
  PlaceReverseResponse,
  PlaceSearchMode,
  PlaceSuggestionsResponse,
} from "./types/places";

/** Where to rank results around. Only a caller with a real centre sends one. */
type Bias = { latitude: number; longitude: number };

/** The query a search sends, with the bias and the Google session token when it has them. */
function searchQuery({
  query,
  mode,
  bias,
  sessionToken,
}: {
  query: string;
  mode: PlaceSearchMode;
  bias?: Bias;
  sessionToken?: string;
}): string {
  const parts = [`q=${q(query)}`, `mode=${mode}`];
  if (bias) parts.push(`lat=${bias.latitude}`, `lon=${bias.longitude}`);
  if (sessionToken) parts.push(`sessionToken=${q(sessionToken)}`);
  return parts.join("&");
}

export const placesApi = {
  /** The rows for what has been typed. `signal` aborts the request a newer keystroke replaced. */
  suggest: (
    args: { query: string; mode: PlaceSearchMode; bias?: Bias; sessionToken?: string },
    signal?: AbortSignal,
  ) => call<PlaceSuggestionsResponse>(`/api/places/suggest?${searchQuery(args)}`, { signal }),

  /** The place behind a picked row. */
  resolve: (
    { id, mode, sessionToken }: { id: string; mode: PlaceSearchMode; sessionToken?: string },
    signal?: AbortSignal,
  ) =>
    call<PlaceResolveResponse>(
      `/api/places/resolve?id=${q(id)}&mode=${mode}${sessionToken ? `&sessionToken=${q(sessionToken)}` : ""}`,
      { signal },
    ),

  /** The city at a point, or null when nothing is known there. */
  reverse: ({ latitude, longitude }: Bias, signal?: AbortSignal) =>
    call<PlaceReverseResponse>(`/api/places/reverse?lat=${latitude}&lon=${longitude}`, { signal }),
};

// Our own /api/map route: what the browser receives. Types only, safe for client components.
// The route answers with NextResponse.json<T>() and ../map.ts returns the same T (ticket 2.7).
import type { Post } from "~/lib/api/types";

/**
 * One event on the map: the pin and the preview card, and nothing else.
 *
 * A whole `PostResponseDto` is deliberately not forwarded — it carries the owner's birth date and
 * photos, the description, the interests and the exact coordinates (web-rules rule 6).
 */
export type MapEvent = Pick<
  Post,
  "id" | "title" | "status" | "participantsCount" | "maximumPeople" | "fromDate" | "toDate" | "payment" | "toPayment"
> & {
  /** The first photo, or null when the event has none. */
  image: string | null;
  /** `currencySymbol(post.currency)`, resolved on the server so the card needs no currency. */
  currencySymbol: string;
  /** Rounded to ~110 m while the exact place is hidden (SPEC rule 33). */
  latitude: number;
  longitude: number;
  /** The street line, or null while the exact place is hidden (SPEC rule 33). */
  address: string | null;
  /** The preview's second location line: the city, else the country, else empty (iOS's own rule). */
  place: string;
};

export type MapEventsResponse = { events: MapEvent[]; lastPage: boolean };

// Shaping a backend event down to its pin and preview card, so the rest of the DTO never leaves the
// server (web-rules rule 6), and so an ask-to-join event's exact spot never leaves it at all.
import { given } from "~/features/feed/logic/dto";
import type { Post } from "~/lib/api/types";
import type { MapEvent } from "~/lib/app-api/types/map";
import { currencySymbol } from "~/lib/format/money";

/** ~110 m: enough to place a pin in the right neighbourhood, not enough to name the door. */
const HIDDEN_PLACES = 3;

const round = (value: number, places: number) => {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
};

/**
 * Whoever is already inside sees the exact spot, the same test `LocationMap` makes on the event
 * page. A host or co-host counts as inside whatever their participation status says.
 */
function seesExactPlace(post: Post): boolean {
  if (!post.askToJoin) return true;
  const role = post.currentUserRole;
  return post.currentUserStatus === "PARTICIPATING" || role === "HOST" || role === "CO_HOST";
}

/**
 * One event as the map draws it (SPEC rules 25–33).
 *
 * For an ask-to-join event the viewer is not in, the pin is rounded to ~110 m and the street line is
 * withheld: iOS pins the exact spot and only hides it in the UI, which the web may not do — a
 * coordinate that reaches the browser has been given away (web-rules rule 6).
 */
export function toMapEvent(post: Post): MapEvent {
  const exact = seesExactPlace(post);
  const places = exact ? undefined : HIDDEN_PLACES;
  return {
    id: post.id,
    title: post.title,
    participantsCount: post.participantsCount,
    // `given`, not `=== undefined`: the backend sends an explicit null where the spec says a field
    // may be absent, and a null carried through draws "14/null" where a participant count belongs
    // and 1 Jan 1970 where a date does. The feed and profile shapers already do this.
    ...(given(post.maximumPeople) ? { maximumPeople: post.maximumPeople } : {}),
    ...(given(post.fromDate) ? { fromDate: post.fromDate } : {}),
    ...(given(post.toDate) ? { toDate: post.toDate } : {}),
    payment: post.payment,
    ...(given(post.toPayment) ? { toPayment: post.toPayment } : {}),
    image: post.images[0] ?? null,
    currencySymbol: currencySymbol(post.currency),
    latitude: places === undefined ? post.location.latitude : round(post.location.latitude, places),
    longitude: places === undefined ? post.location.longitude : round(post.location.longitude, places),
    address: exact ? (post.location.address ?? null) : null,
    // iOS's own second location line: the city, else the country, else nothing at all.
    place: post.location.city ?? post.location.country ?? "",
  };
}

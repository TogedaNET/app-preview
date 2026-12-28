// The join sheet's view of an event, built on the server from the viewer's own PostResponseDto, and the
// page's copy of it. Pure, so it can be tested.
import { given } from "~/lib/dto/given";
import type { Post } from "~/lib/api/types";
import type { EventStatusResponse, EventViewer } from "~/lib/app-api/types/events";
import { showsExactVenue } from "./rules";
import { locationCityAndCountry } from "~/lib/format/text";

export function toEventViewer(post: Post, username: string, clubBannedForCurrentUser: boolean): EventViewer {
  const isOwner = post.owner.id === username;
  // iOS reveals an ask-to-join event's exact location only once the viewer is in.
  const showsVenue = showsExactVenue({ ...post, isOwner });
  return {
    id: post.id,
    title: post.title,
    status: post.status,
    currentUserStatus: post.currentUserStatus,
    currentUserArrivalStatus: post.currentUserArrivalStatus,
    askToJoin: post.askToJoin,
    payment: post.payment,
    toPayment: post.toPayment,
    currency: post.currency,
    // The three the sheet renders as a value. The backend sends null for an absent one, and a
    // null carried through draws "4/null" and 1 Jan 1970.
    ...(given(post.maximumPeople) ? { maximumPeople: post.maximumPeople } : {}),
    participantsCount: post.participantsCount,
    allowJoinAfterStart: post.allowJoinAfterStart,
    needsLocationalConfirmation: post.needsLocationalConfirmation,
    ...(given(post.fromDate) ? { fromDate: post.fromDate } : {}),
    ...(given(post.toDate) ? { toDate: post.toDate } : {}),
    bannedForCurrentUser: post.bannedForCurrentUser,
    clubId: post.clubId,
    ownerPaysStripeFee: post.ownerPaysStripeFee,
    description: post.description,
    image: post.images[0] ?? null,
    place: locationCityAndCountry(post.location),
    venue: showsVenue ? { name: post.location.name, address: post.location.address ?? null } : null,
    requiredTierIds: [...(post.requiredTiers ?? [])].sort((a, b) => a.sortOrder - b.sortOrder).map((t) => t.id),
    hostFirstName: post.owner.firstName,
    isOwner,
    clubBannedForCurrentUser,
  };
}

/**
 * The page's copy of the viewer's status once the sheet has a fresh (or assumed) event: the viewer's
 * fields follow the event; the role stays what the last read said.
 */
export function withViewer(old: EventStatusResponse | undefined, event: EventViewer): EventStatusResponse {
  return {
    currentUserStatus: event.currentUserStatus,
    currentUserRole: old?.currentUserRole ?? "NORMAL",
    currentUserArrivalStatus: event.currentUserArrivalStatus ?? "NONE",
    event,
  };
}

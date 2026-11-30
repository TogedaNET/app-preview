// The join sheet's view of an event, built on the server from the viewer's own PostResponseDto.
// Pure, so it can be tested; only the routes call it.
import type { Post } from "~/lib/api/types";
import type { EventViewer } from "~/lib/app-api/types";
import { locationCityAndCountry } from "~/lib/club-membership/format";

export function toEventViewer(post: Post, username: string, clubBannedForCurrentUser: boolean): EventViewer {
  const isOwner = post.owner.id === username;
  // iOS reveals an ask-to-join event's exact location only once the viewer is in.
  const showsVenue = !post.askToJoin || isOwner || post.currentUserStatus === "PARTICIPATING";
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
    maximumPeople: post.maximumPeople,
    participantsCount: post.participantsCount,
    allowJoinAfterStart: post.allowJoinAfterStart,
    needsLocationalConfirmation: post.needsLocationalConfirmation,
    fromDate: post.fromDate,
    toDate: post.toDate,
    bannedForCurrentUser: post.bannedForCurrentUser,
    clubId: post.clubId,
    ownerPaysStripeFee: post.ownerPaysStripeFee,
    description: post.description,
    image: post.images[0] ?? null,
    place: locationCityAndCountry(post.location),
    venue: showsVenue ? { name: post.location.name, address: post.location.address ?? null } : null,
    requiredTierIds: [...(post.requiredTiers ?? [])].sort((a, b) => a.sortOrder - b.sortOrder).map((t) => t.id),
    isOwner,
    clubBannedForCurrentUser,
  };
}

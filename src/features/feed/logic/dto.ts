// Shaping a backend event, club or activity down to what a feed card draws, so the rest of the DTO
// never leaves the server (web-rules rule 6). Pure, and tested: the privacy rules below are the
// reason this file exists, and a rule only a route enforces is a rule nobody can check.
import type { Activity, Club, MiniUser, Post } from "~/lib/api/types";
import type { ClubStatusResponse } from "~/lib/app-api/types/clubs";
import type { FeedActivity, FeedClub, FeedEvent, FeedPerson } from "~/lib/app-api/types/feed";
import { currencySymbol, formatPriceRange } from "~/lib/format/money";
import { locationCityAndCountry } from "~/lib/format/text";
import { directionsAllowed, memberCountLabel } from "./cards";

/**
 * Whether the backend really sent this field. The spec marks `maximumPeople`, `fromDate` and
 * `toDate` optional, but the backend sends an explicit `null` for each of them — four of five
 * events in the test data have `"maximumPeople": null` — and a `null` passed on as if it were a
 * number draws "3/null" on the card and 1 Jan 1970 as the date. Checked against the real answers
 * on 2026-12-18.
 */
export function given<T>(value: T | null | undefined): value is T {
  return value !== undefined && value !== null;
}

/** A person as a card shows them: their name, their first photo, and the role that earns a seal. */
function toPerson(user: MiniUser, { withRole = false } = {}): FeedPerson {
  const photo = user.profilePhotos[0];
  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    ...(given(photo) ? { photo } : {}),
    ...(withRole ? { role: user.userRole } : {}),
  };
}

export function toFeedEvent(post: Post, viewerId: string): FeedEvent {
  const coords = { latitude: post.location.latitude, longitude: post.location.longitude };
  return {
    id: post.id,
    title: post.title,
    status: post.status,
    currentUserStatus: post.currentUserStatus,
    accessibility: post.accessibility,
    askToJoin: post.askToJoin,
    needsLocationalConfirmation: post.needsLocationalConfirmation,
    savedByCurrentUser: post.savedByCurrentUser,
    participantsCount: post.participantsCount,
    ...(given(post.maximumPeople) ? { maximumPeople: post.maximumPeople } : {}),
    ...(given(post.fromDate) ? { fromDate: post.fromDate } : {}),
    ...(given(post.toDate) ? { toDate: post.toDate } : {}),
    image: post.images[0] ?? null,
    owner: toPerson(post.owner, { withRole: true }),
    isOwner: post.owner.id === viewerId,
    price: formatPriceRange(post.payment, post.toPayment, currencySymbol(post.currency)),
    place: locationCityAndCountry(post.location),
    hasTierLimit: (post.requiredTiers ?? []).length > 0,
    // The one field the browser is told only when it is entitled to it: where the event actually is.
    ...(directionsAllowed(post) ? { coords } : {}),
  };
}

/**
 * The viewer's standing in a club, from the club the feed already read. The same mapping as
 * `club-membership/server/getClubStatus`, which fetches one club by id; the feed has thirty in hand
 * and must not ask again for each. (Follow-up: one shared mapper for both.)
 */
function toClubStatus(club: Club, viewerId: string): ClubStatusResponse {
  return {
    currentUserStatus: club.currentUserStatus ?? "NONE",
    currentUserRole: club.currentUserRole ?? "NORMAL",
    hasTiers: club.hasTiers ?? false,
    askToJoin: club.askToJoin,
    bannedForCurrentUser: club.bannedForCurrentUser ?? false,
    subscriptionTierId: club.currentUserSubscription?.tierId ?? null,
    subscriptionTierName: club.currentUserSubscription?.tierName ?? null,
    subscriptionStatus: club.currentUserSubscription?.status ?? null,
    isOwner: club.owner.id === viewerId,
    membersCount: club.membersCount,
  };
}

export function toFeedClub(club: Club, viewerId: string): FeedClub {
  return {
    id: club.id,
    title: club.title,
    accessibility: club.accessibility,
    askToJoin: club.askToJoin,
    membersCount: club.membersCount,
    image: club.images[0] ?? null,
    owner: toPerson(club.owner),
    isOwner: club.owner.id === viewerId,
    hasTiers: club.hasTiers ?? false,
    place: locationCityAndCountry(club.location),
    // Two avatars are drawn; the label still counts everyone the backend sent.
    members: club.previewMembers.slice(0, 2).map((member) => toPerson(member)),
    memberCountLabel: memberCountLabel(club.previewMembers.map((member) => member.firstName)),
    coords: { latitude: club.location.latitude, longitude: club.location.longitude },
    status: toClubStatus(club, viewerId),
  };
}

/**
 * One row of the friends feed, or null when there is nothing to draw — iOS skips such a row too
 * (`FriendsFeedView.swift:29-39`), and the web drops it before it reaches the browser.
 *
 * Which card is drawn follows what the backend sent, and the sentence follows `activityType`, as on
 * iOS: the two can disagree, and iOS believes each of them about its own half.
 */
export function toFeedActivity(activity: Activity, viewerId: string): FeedActivity | null {
  const shared = { id: String(activity.id), type: activity.activityType, actor: toPerson(activity.user) };
  if (activity.post) return { ...shared, kind: "event", event: toFeedEvent(activity.post, viewerId) };
  if (activity.club) return { ...shared, kind: "club", club: toFeedClub(activity.club, viewerId) };
  return null;
}

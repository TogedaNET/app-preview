// Our own /api feed routes: the types both sides check against.
// Each route answers with NextResponse.json<T>() and ../feed.ts returns the same T.
// Types only: safe for client components.
import type { ActivityType, Club, MiniUser, Post } from "~/lib/api/types";
import type { ClubStatusResponse } from "./clubs";

/** A person on a card: the host, a club's preview member, a friend who did something. */
export type FeedPerson = Pick<MiniUser, "id" | "firstName" | "lastName"> & {
  photo?: string;
  /** Only for the seal beside a host's name: AMBASSADOR and PARTNER draw one, nothing else does. */
  role?: MiniUser["userRole"];
};

/** Where the directions button sends the viewer. Absent when they may not see where it is. */
export type FeedCoords = { latitude: number; longitude: number };

/**
 * One event in the feed (iOS `PostCell`). An allowlist, not `PostResponseDto`: the DTO also carries
 * the description, the interests, every other photo, the chat room, the fee settings, the required
 * tiers, the rating and the host's birth date, occupation and home location (web-rules rule 6).
 *
 * `price` is the finished label and `place` the finished "City, Country": neither needs the raw
 * numbers or the exact coordinates in the browser. The dates stay as the backend's strings, because
 * only the browser knows the viewer's time zone.
 */
export type FeedEvent = Pick<
  Post,
  | "id"
  | "title"
  | "status"
  | "currentUserStatus"
  | "accessibility"
  | "askToJoin"
  | "needsLocationalConfirmation"
  | "savedByCurrentUser"
  | "participantsCount"
  | "maximumPeople"
  | "fromDate"
  | "toDate"
> & {
  image: string | null;
  owner: FeedPerson;
  /** The viewer hosts it (`owner.id` is the session's username). */
  isOwner: boolean;
  /** "Free", "€20" or "€20 – €50", as iOS's `eventPriceLabel` writes it. */
  price: string;
  /** "City, Country" (`locationCityAndCountry`); the card cuts it to 25 characters. */
  place: string;
  /** The event is open only to certain club tiers ("Tier Limit"). */
  hasTierLimit: boolean;
  /** Present only when the viewer is in, or the event is not ask-to-join (SPEC rule 12). */
  coords?: FeedCoords;
};

/**
 * One club in the feed (iOS `ClubCell`). An allowlist for the same reason: `ClubDto` carries the
 * description, the memories, every tier, the permissions, the chat room and every preview member.
 *
 * `status` is the viewer's own standing, so the membership sheet opens on the right page without a
 * second read (it decides its entry page the moment it mounts).
 */
export type FeedClub = Pick<Club, "id" | "title" | "accessibility" | "askToJoin" | "membersCount"> & {
  image: string | null;
  owner: FeedPerson;
  isOwner: boolean;
  hasTiers: boolean;
  /** "City, Country"; the card cuts it to 25 characters. */
  place: string;
  /** The first two preview members, for the stacked avatars. */
  members: FeedPerson[];
  /** "Ada, Grace and more" / "Ada, Grace" / "Ada" / "" (SPEC rule 24). */
  memberCountLabel: string;
  /** Clubs always offer directions: a club's place is its public meeting point. */
  coords: FeedCoords;
  status: ClubStatusResponse;
};

/**
 * One row of the friends feed. `kind` says which card to draw and comes from what the backend sent;
 * `type` says what the sentence above it reads. iOS keeps them apart the same way: the card follows
 * `post`/`club`, the words follow `activityType`.
 *
 * A union, so a row structurally cannot be drawn without the thing it is about; the route drops the
 * rows that have neither (SPEC rule 19).
 */
export type FeedActivity = {
  /** `ActivityDto.id` is an int64; the route sends it as a string for the list's keys. */
  id: string;
  type: ActivityType;
  actor: FeedPerson;
} & ({ kind: "event"; event: FeedEvent } | { kind: "club"; club: FeedClub });

export type EventsFeedResponse = { items: FeedEvent[]; lastPage: boolean };
export type ClubsFeedResponse = { items: FeedClub[]; lastPage: boolean };
export type ActivityFeedResponse = { items: FeedActivity[]; lastPage: boolean };

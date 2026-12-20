import type { z } from "zod";
import type {
  Badge,
  BadgeSupply,
  BadgeTask,
  BaseLocation,
  Club,
  ClubSubscriptionStatus,
  MiniUser,
  Post,
  UserInfo,
} from "~/lib/api/types";
import type { changePasswordSchema, deleteAccountSchema, patchProfileSchema, privacySchema } from "../schemas/users";

// Our own /api/users/me routes for the profile: the types both sides check against.
// Each route answers with NextResponse.json<T>() and ../users.ts returns the same T.
// Types only: safe for client components.

/** The three numbers the stats row can't get from `/api/users/me` (SPEC rules 4, 5). */
export type MeStatsResponse = {
  /** `getFriends(me, 0, 1).listCount` — fresher than `me.friendsCount` (SPEC rule 5). */
  friends: number;
  /** `receivedRatingsForParticipatedEvents(me, 0, 1).listCount`. */
  likes: number;
  noShows: number;
};

/** The earned badges, the one task the profile shows (SPEC rule 21) and the world's remaining supply. */
export type MeBadgesResponse = {
  badges: Badge[];
  task: BadgeTask | null;
  supply: BadgeSupply;
};

/**
 * What a compact event card draws (iOS `EventComponent`). A whole `PostResponseDto` satisfies it,
 * so the feed's own reads can use the same card; the route sends only this much, because the DTO
 * also carries the owner's birth date, photos and location, the event's description and its exact
 * coordinates (web-rules rule 6).
 */
export type EventCardData = Pick<
  Post,
  "id" | "title" | "status" | "participantsCount" | "maximumPeople" | "fromDate"
> & {
  /** The first photo, or null when the event has none. */
  image: string | null;
  owner: Pick<MiniUser, "id" | "firstName" | "lastName">;
  location: Pick<BaseLocation, "name" | "city" | "state" | "country">;
};

/** What a compact club card draws (iOS `GroupComponent`); a whole `ClubDto` satisfies it. */
export type ClubCardData = Pick<
  Club,
  "id" | "title" | "accessibility" | "askToJoin" | "membersCount" | "currentUserRole"
> & {
  image: string | null;
  owner: Pick<MiniUser, "id" | "firstName" | "lastName">;
  location: Pick<BaseLocation, "name">;
};

/** One page of a list, with the total the section heading shows. */
export type MePageResponse<T> = { items: T[]; listCount: number; lastPage: boolean };

export type MeEventsResponse = MePageResponse<EventCardData>;

export type MeClubsResponse = MePageResponse<ClubCardData>;

// Our own /api routes, the signed-in person's own data (ticket 1.10: settings).
// Each route answers with NextResponse.json<T>() and ../users.ts returns the same T.
// Types only: safe for client components.

export type ChangePasswordRequest = z.input<typeof changePasswordSchema>;
export type PrivacyRequest = z.input<typeof privacySchema>;
export type DeleteAccountRequest = z.input<typeof deleteAccountSchema>;

/** One page of a paged list, in `usePagedList`'s shape. */
export type PageResponse<T> = { items: T[]; lastPage: boolean };

/**
 * A blocked person, cut to what the row draws. The spec's `profilePhotos` is a required array that
 * may still be empty, so the photo is optional here and `Avatar` falls back to initials; iOS reads
 * `profilePhotos[0]` and would trap (`BlockedUsersView.swift:37`).
 */
export type BlockedUser = Pick<MiniUser, "id" | "firstName" | "lastName"> & { photo?: string };

export type BlockedUsersResponse = PageResponse<BlockedUser>;

/**
 * A saved event, cut to what the tile draws (iOS `EventComponent`). `ownedByMe` is resolved on the
 * server, so the browser never needs anyone's id to decide the "Hosted" badge.
 */
export type SavedEvent = Pick<Post, "id" | "title" | "status" | "participantsCount"> & {
  photo?: string;
  ownerName: string;
  ownedByMe: boolean;
  fromDate?: string;
  maximumPeople?: number;
  place: string;
};

export type SavedEventsResponse = PageResponse<SavedEvent>;

/**
 * One of the signed-in person's club subscriptions, cut to what the My Memberships row draws (iOS
 * `MembershipRowView`): the club it belongs to and the five subscription fields the status pill
 * reads. `id` is the subscription's own id — the row's key, and iOS's de-dup key, because the
 * backend can answer with the same subscription twice (`MyMembershipsViewModel.appendPage`).
 *
 * `ClubSubscriptionDto`'s `tierId`, `creditBalance`, `creditCurrency` and `priceChangeStatus` stay
 * on the server: the row shows none of them, and a credit balance is money.
 */
export type MyMembership = {
  id: string;
  clubId: string;
  clubTitle: string;
  clubImage?: string;
  tierName: string;
  status: ClubSubscriptionStatus;
  cancelAtPeriodEnd?: boolean;
  currentPeriodEnd?: string;
  pendingTierId?: string;
  pendingTierStartDate?: string;
};

export type MembershipsResponse = PageResponse<MyMembership>;

// --- Edit profile (ticket 1.8) ---

/**
 * The birthday route's answer. Not `SuccessResponse`, whose `success` is the literal `true`: the
 * backend can answer `success: false` without raising, and that is a real outcome the form shows
 * iOS's retry copy for (`EditProfileBirthdayView.swift:160-164`).
 */
export type BirthdayResponse = { success: boolean };

/** What `PATCH /api/users/me/birthday` accepts: `YYYY-MM-DD`, zero-padded. */
export type BirthdayRequest = { birthDate: string };

/** What `PATCH /api/users/me` accepts: the Edit Profile screen's own fields, nothing else. */
export type PatchProfileRequest = z.input<typeof patchProfileSchema>;

// --- Someone else's profile (ticket 1.9) ---

/**
 * What the browser is told about another person. An allowlist, not the backend's DTO: `UserInfoDto`
 * also carries their email, phone number, Stripe account id, email and phone verification flags,
 * subscription flag, chat room id, created date and the latitude and longitude of where they live
 * (web-rules rule 6). iOS receives all of it and chooses what to draw; a browser payload is
 * readable by whoever opened the page, so the route sends only this much.
 *
 * Two deliberate narrowings beyond dropping fields:
 * - `location` keeps only its name. The coordinates are where a person lives.
 * - `age` replaces `birthDate`. The screen shows "27y", so the exact date never needs to leave the
 *   server; iOS leaks it only because it holds the whole DTO.
 */
export type PublicUser = Pick<
  UserInfo,
  | "id"
  | "firstName"
  | "lastName"
  | "visibleGender"
  | "userRole"
  | "occupation"
  | "profilePhotos"
  | "interests"
  | "details"
  | "participatedPostsCount"
  | "friendsCount"
  | "currentFriendshipStatus"
> & {
  location: { name: string };
  age: number | null;
  /**
   * Null when the owner keeps it hidden: `visibleGender` is their own toggle, and the value only
   * travels when something is entitled to use it — the chip, or the respond sheet's emoji on an
   * incoming request. See `toPublicUser`.
   */
  gender: UserInfo["gender"] | null;
};

/** Why a profile is covered up, in the order iOS checks (`UserProfileView.swift:98-103`). */
export type CoveredReason = "blockedByYou" | "blockedYou" | "deleted" | "bannedFromTogeda";

/**
 * A profile, or the reason it is covered. A union so that the covered case structurally cannot
 * carry anything about the person: iOS draws a placeholder over a DTO it still holds, and the web
 * must not send the DTO at all.
 *
 * `eventsLocked` and `clubsLocked` are already resolved for this viewer, so the raw
 * friends-only flags stay on the server too.
 */
export type UserProfileResponse =
  | { state: "visible"; user: PublicUser; eventsLocked: boolean; clubsLocked: boolean }
  | { state: "covered"; reason: CoveredReason };

/** The stats row for someone else: 1.7's three numbers plus the friends you have in common. */
export type UserStatsResponse = MeStatsResponse & { mutuals: number };

/**
 * Somebody else's earned badges. No task and no supply: both describe the person asking, not the
 * person being looked at.
 */
export type UserBadgesResponse = { badges: Badge[] };

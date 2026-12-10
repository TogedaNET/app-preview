import type { z } from "zod";
import type { Badge, BadgeSupply, BadgeTask, BaseLocation, Club, MiniUser, Post } from "~/lib/api/types";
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

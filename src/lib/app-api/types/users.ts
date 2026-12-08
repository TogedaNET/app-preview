// Our own /api/users/me routes for the profile: the types both sides check against.
// Each route answers with NextResponse.json<T>() and ../users.ts returns the same T.
// Types only: safe for client components.
import type { Badge, BadgeSupply, BadgeTask, BaseLocation, Club, MiniUser, Post } from "~/lib/api/types";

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

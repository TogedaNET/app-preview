import type { MiniUser } from "~/lib/api/types";
import type { ClubCardData, EventCardData } from "./users";

// Our own /api/search routes: the types both sides check against.
// Each route answers with NextResponse.json<T>() and ../search.ts returns the same T.
// Types only: safe for client components.

/**
 * A person in the results (iOS's search row: photo, name, and the seal their role earns).
 *
 * Narrower than `MiniUser`, which also carries their `occupation`, their `birthDate` and the
 * `location` they live in — with its latitude and longitude. A search row draws none of those, and
 * anything sent to the browser is readable by whoever typed the query, so they stay on the server
 * (web-rules rule 6).
 */
export type SearchPerson = Pick<MiniUser, "id" | "firstName" | "lastName" | "userRole"> & {
  /** Their first photo, when they have one; `Avatar` falls back to an initial. */
  photo?: string;
};

/** Events and clubs come back as the compact cards 1.7 already shapes (`EventCardData`, `ClubCardData`). */
export type SearchEventsResponse = { items: EventCardData[]; lastPage: boolean };
export type SearchPeopleResponse = { items: SearchPerson[]; lastPage: boolean };
export type SearchClubsResponse = { items: ClubCardData[]; lastPage: boolean };

/**
 * What a recent search remembers (iOS `RecentSearchItem`), with iOS's own reason for keeping it
 * this small: "Kept small (not the full DTO) so schema changes can't break decoding."
 *
 * It is also what `/api/search/recents/[kind]/[id]` answers, so the check that a recent still exists
 * cannot turn into a way of reading a whole event, club or person by id.
 */
export type RecentSnapshot = {
  id: string;
  title: string;
  /** An event's host, "First Last". Events only, as on iOS. */
  subtitle?: string;
  image?: string;
  /** People only: the seal beside the name. */
  userRole?: MiniUser["userRole"];
};

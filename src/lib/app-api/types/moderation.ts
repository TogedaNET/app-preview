// Our own /api routes, moderation: the banned lists of an event and of a club (ticket 3.4).
// Each route answers with NextResponse.json<T>() and ../moderation.ts returns the same T.
// Types only: safe for client components.
import type { PersonRowData } from "./events";

/**
 * One banned person, as a staff viewer may have them: the five fields every people row draws
 * (`toPersonRow`), plus when the ban happened. Nothing else of `BannedUserDto.user` leaves the
 * server.
 */
export type BannedPersonRow = PersonRowData & {
  /** `BannedUserDto.bannedAt`, the backend's ISO date-time. */
  bannedAt: string;
};

/**
 * A page of them. `total` is the backend's `listCount`, which the screen's "N banned" line needs —
 * the rows loaded so far would undercount a list with more pages.
 */
export type BansResponse = { items: BannedPersonRow[]; lastPage: boolean; total: number };

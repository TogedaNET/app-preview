// Every query key, so a read and the writes that change it name the same data (ARCHITECTURE §5).
// Keys start with the domain and the id: invalidating `eventKeys.event(id)` reaches all of one event.
import type { TicketCartItem } from "~/lib/api/types";

export const eventKeys = {
  all: ["events"] as const,
  event: (eventId: string) => [...eventKeys.all, eventId] as const,
  /** The event as the viewer sees it (`/status`). */
  status: (eventId: string) => [...eventKeys.event(eventId), "status"] as const,
  tickets: (eventId: string) => [...eventKeys.event(eventId), "tickets"] as const,
  /** A flat-price event's fees for this viewer. */
  fees: (eventId: string) => [...eventKeys.event(eventId), "fees"] as const,
  cartQuotes: (eventId: string) => [...eventKeys.event(eventId), "cart-quote"] as const,
  cartQuote: (eventId: string, items: readonly TicketCartItem[], promoCode: string | null) =>
    [...eventKeys.cartQuotes(eventId), items, promoCode] as const,
};

export const clubKeys = {
  all: ["clubs"] as const,
  club: (clubId: string) => [...clubKeys.all, clubId] as const,
  /** The viewer's standing in the club (`/status`). */
  status: (clubId: string) => [...clubKeys.club(clubId), "status"] as const,
  /** The club, its tiers, the viewer's subscription and any price change (`/membership`). */
  membership: (clubId: string) => [...clubKeys.club(clubId), "membership"] as const,
  tierFees: (clubId: string, tierId: string) => [...clubKeys.club(clubId), "tiers", tierId, "fees"] as const,
};

export const userKeys = {
  all: ["users"] as const,
  /** The signed-in person's own profile (`/api/users/me`). */
  me: () => [...userKeys.all, "me"] as const,
  /** Friends, likes and no-shows for the profile's stats row. */
  meStats: () => [...userKeys.me(), "stats"] as const,
  /** The earned badges, the badge task on show, and the badge supply. */
  meBadges: () => [...userKeys.me(), "badges"] as const,
  meEvents: () => [...userKeys.me(), "events"] as const,
  meClubs: () => [...userKeys.me(), "clubs"] as const,
  /** The people they have blocked, paged (`/api/users/me/blocked`). */
  blocked: () => [...userKeys.all, "me", "blocked"] as const,
  /** Their saved events, paged (`/api/users/me/saved`). */
  saved: () => [...userKeys.all, "me", "saved"] as const,
};

export const blockKeys = {
  all: ["block"] as const,
  /** The blocked person's own case (`/api/blocked/case`). No id: it comes from their cookie. */
  case: () => [...blockKeys.all, "case"] as const,
};

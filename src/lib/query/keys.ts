// Every query key, so a read and the writes that change it name the same data (ARCHITECTURE §5).
// Keys start with the domain and the id: invalidating `eventKeys.event(id)` reaches all of one event.
import type { TicketCartItem } from "~/lib/api/types";
import type { FeedSearch } from "~/lib/app-api/feed";
import type { MemberTab } from "~/lib/app-api/types/clubs";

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

  // The event's people (ticket 3.3). All three screens read these keys, so the entry row at the top
  // of the participants list and the page it leads to share one cache — which is what iOS gets from
  // passing one EventViewModel between them (`UserJoinRequestsView.swift:97-100`).
  people: (eventId: string) => [...eventKeys.event(eventId), "people"] as const,
  /** Every participants list at once, so one change can be applied to all of them. */
  participants: (eventId: string) => [...eventKeys.people(eventId), "participants"] as const,
  participantsTab: (eventId: string, tab: "all" | "mutual") =>
    [...eventKeys.participants(eventId), tab] as const,
  participantsSearch: (eventId: string, query: string) =>
    [...eventKeys.participants(eventId), "search", query] as const,
  joinRequests: (eventId: string) => [...eventKeys.people(eventId), "requests"] as const,
  waitlist: (eventId: string) => [...eventKeys.people(eventId), "waitlist"] as const,
  /** Who the host removed and banned (ticket 3.4). The entry row and the list share it. */
  bans: (eventId: string) => [...eventKeys.people(eventId), "bans"] as const,
};

export const clubKeys = {
  all: ["clubs"] as const,
  club: (clubId: string) => [...clubKeys.all, clubId] as const,
  /** The viewer's standing in the club (`/status`). */
  status: (clubId: string) => [...clubKeys.club(clubId), "status"] as const,
  /** The club, its tiers, the viewer's subscription and any price change (`/membership`). */
  membership: (clubId: string) => [...clubKeys.club(clubId), "membership"] as const,
  tierFees: (clubId: string, tierId: string) => [...clubKeys.club(clubId), "tiers", tierId, "fees"] as const,
  /** Who an admin removed and banned (ticket 3.4). 4.2's members screen reads the same key. */
  bans: (clubId: string) => [...clubKeys.club(clubId), "bans"] as const,

  // The club's people (ticket 4.2). The members screen's Join Requests entry row and the page it
  // leads to share one key, as the event side's pair do — which is what iOS gets from handing one
  // ClubViewModel to both screens (`ClubJoinRequestsView.swift:12`).
  people: (clubId: string) => [...clubKeys.club(clubId), "people"] as const,
  /** Every members list at once, so one change can be applied to all of them. */
  members: (clubId: string) => [...clubKeys.people(clubId), "members"] as const,
  membersTab: (clubId: string, tab: MemberTab) => [...clubKeys.members(clubId), tab] as const,
  membersSearch: (clubId: string, query: string) => [...clubKeys.members(clubId), "search", query] as const,
  requests: (clubId: string) => [...clubKeys.people(clubId), "requests"] as const,

  /** The club's own events, paged (ticket 4.4). The club page's strip is a server read, not a query. */
  eventsPaged: (clubId: string) => [...clubKeys.club(clubId), "events", "paged"] as const,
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
  /** Their club subscriptions, paged (`/api/users/me/memberships`, ticket 4.3). */
  memberships: () => [...userKeys.all, "me", "memberships"] as const,

  // Somebody else's profile (ticket 1.9). Keyed by id, so two profiles never share a cache entry.
  user: (id: string) => [...userKeys.all, "profile", id] as const,
  userStats: (id: string) => [...userKeys.user(id), "stats"] as const,
  userBadges: (id: string) => [...userKeys.user(id), "badges"] as const,
  // The profile's strips read one short page; the full list pages read many. They must not
  // share a key: one is a plain query holding `{ items, listCount, lastPage }`, the other an
  // infinite query holding `{ pages, pageParams }`, and whichever wrote the entry last would
  // hand the other the wrong shape — TanStack reads `pages.length` while building the observer,
  // so the page throws during render rather than showing anything. Both still sit under
  // `user(id)`, so invalidating the profile clears the strips and the lists together.
  userEvents: (id: string) => [...userKeys.user(id), "events"] as const,
  userClubs: (id: string) => [...userKeys.user(id), "clubs"] as const,
  userEventsPaged: (id: string) => [...userKeys.user(id), "events", "paged"] as const,
  userClubsPaged: (id: string) => [...userKeys.user(id), "clubs", "paged"] as const,

  // The reputation screen (ticket 3.6). All three sit under `user(id)`, so invalidating a profile
  // clears them with it. The two lists are separate keys because iOS keeps two arrays and loads the
  // ratings only when their tab is first opened — switching back must not throw a page away.
  reputation: (id: string) => [...userKeys.user(id), "reputation"] as const,
  likesReceived: (id: string) => [...userKeys.user(id), "likes-received"] as const,
  ratingsReceived: (id: string) => [...userKeys.user(id), "ratings-received"] as const,
};

/**
 * The three Home feeds (ticket 2.1). The two that search are keyed by what they searched for, so a
 * different city, distance or sort is a different list rather than a refresh of this one — and the
 * rows a person scrolled to stay where they were when they come back to them.
 *
 * All three are infinite queries and nothing plain lives under `["feed"]`: a plain query and an
 * infinite one must never share a key (see keys.test.ts).
 */
export const feedKeys = {
  all: ["feed"] as const,
  /** Every events feed, whatever it searched for: one optimistic save reaches all of them. */
  eventsAll: () => [...feedKeys.all, "events"] as const,
  clubsAll: () => [...feedKeys.all, "clubs"] as const,
  events: (search: FeedSearch) => [...feedKeys.eventsAll(), search] as const,
  clubs: (search: FeedSearch) => [...feedKeys.clubsAll(), search] as const,
  /** No search: it is this person's own friends, wherever they are. */
  activity: () => [...feedKeys.all, "activity"] as const,
};

export const blockKeys = {
  all: ["block"] as const,
  /** The blocked person's own case (`/api/blocked/case`). No id: it comes from their cookie. */
  case: () => [...blockKeys.all, "case"] as const,
};

export const placeKeys = {
  all: ["places"] as const,
  /** The city at a point (`/api/places/reverse`), keyed on the point it was looked up for. */
  city: (point: { latitude: number; longitude: number } | null) =>
    [...placeKeys.all, "city", point?.latitude ?? null, point?.longitude ?? null] as const,
};

/**
 * The three searches (ticket 2.6), each keyed by the query it searched for. That is what makes a
 * stale reply harmless: it lands under its own query and is never drawn beneath a newer one, so
 * the web needs no equivalent of iOS's `searchGeneration` counter.
 *
 * All three are infinite queries; nothing plain lives under `["search"]` (see keys.test.ts).
 */
export const searchKeys = {
  all: ["search"] as const,
  events: (query: string) => [...searchKeys.all, "events", query] as const,
  people: (query: string) => [...searchKeys.all, "people", query] as const,
  clubs: (query: string) => [...searchKeys.all, "clubs", query] as const,
};

/** Links inside what somebody is writing (ticket 5.3). The key is the set of links asked about: a
 * candidate list is not a keystroke, so the same text never asks twice, and deleting a link and
 * typing it back costs nothing. */
export const linkKeys = {
  all: ["links"] as const,
  /** Which of these links lead off Togeda. */
  offPlatform: (links: readonly string[]) => [...linkKeys.all, "off-platform", links] as const,
};

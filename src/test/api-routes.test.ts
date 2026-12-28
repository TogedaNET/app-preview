// Every browser client call (src/lib/app-api) reaches a route that exists, with the method that
// route exports, and every route has a client call (ticket 0.3 regrouped the /api URLs).
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { authApi } from "~/lib/app-api/auth";
import { clubPeopleApi } from "~/lib/app-api/club-people";
import { clubsApi } from "~/lib/app-api/clubs";
import { eventPeopleApi } from "~/lib/app-api/event-people";
import { eventsApi } from "~/lib/app-api/events";
import { type FeedSearch, feedApi } from "~/lib/app-api/feed";
import { mediaApi } from "~/lib/app-api/media";
import { bansApi } from "~/lib/app-api/moderation";
import { participationApi } from "~/lib/app-api/participation";
import { linksApi } from "~/lib/app-api/links";
import { mapApi } from "~/lib/app-api/map";
import { placesApi } from "~/lib/app-api/places";
import { reportsApi } from "~/lib/app-api/reports";
import { searchApi } from "~/lib/app-api/search";
import { blockedApi } from "~/lib/app-api/blocked";
import { uploadsApi } from "~/lib/app-api/uploads";
import { userProfileApi } from "~/lib/app-api/user-profile";
import { reviewsApi } from "~/lib/app-api/reviews";
import { usersApi } from "~/lib/app-api/users";

const API = resolve(__dirname, "../app/api");

/** An allow-listed photo URL, the only kind the media route accepts. */
const PHOTO_URL = "https://togeda-post-photos.s3.eu-central-1.amazonaws.com/WEB_x.jpeg";

/** One map region: a centre and a span in degrees, the shape the region search takes. */
const REGION = { latitude: 42.6977, longitude: 23.3219, latitudeSpan: 0.2, longitudeSpan: 0.2 };

const cart = { items: [{ ticketId: "t1", quantity: 2 }] };
const profile = {
  firstName: "A",
  lastName: "B",
  gender: "FEMALE" as const,
  birthDate: "2000-01-01",
  visibleGender: true,
  occupation: "",
  phoneNumber: "",
  profilePhotos: [],
  location: { name: "", address: "", city: "", state: "", country: "", latitude: 0, longitude: 0 },
  interests: [],
};

/** Where a feed looks: the centre, the distance and the sort (ticket 2.1). */
const where: FeedSearch = { latitude: 42.6977, longitude: 23.3219, distance: 3_000_000, sortBy: "NEARBY_NEWEST" };

/** A complete Edit Profile save (ticket 1.8): every field the form owns, all rules satisfied. */
const profileEdits = {
  firstName: "Ada",
  lastName: "Lovelace",
  occupation: "Developer",
  gender: "FEMALE" as const,
  visibleGender: true,
  subToEmail: false,
  location: { name: "London", address: "", city: "London", state: "England", country: "United Kingdom", latitude: 51.5, longitude: -0.12 },
  interests: [
    { name: "Hiking", icon: "\u{1F97E}", category: "Outdoors" },
    { name: "Coffee", icon: "\u2615", category: "Food" },
    { name: "Chess", icon: "\u265F", category: "Games" },
    { name: "Cinema", icon: "\u{1F3AC}", category: "Culture" },
    { name: "Running", icon: "\u{1F3C3}", category: "Sport" },
  ],
  profilePhotos: [PHOTO_URL],
  details: {
    bio: "Hello", education: null, personalityType: null, workout: null, relationshipStatus: null,
    instagram: null, tiktok: null, x: null, linkedin: null, height: 170,
  },
};

// [name, call, the route file it must reach, the method, the JSON body it must send]
const calls: Array<[string, () => Promise<unknown>, string, string, unknown?]> = [
  ["authApi.getMe", () => authApi.getMe(), "users/me", "GET"],
  ["authApi.saveProfile", () => authApi.saveProfile(profile), "users/me/profile", "POST", profile],
  ["authApi.googleSignIn", () => authApi.googleSignIn("code"), "auth/google", "POST", { code: "code" }],
  ["authApi.login", () => authApi.login({ email: "a@b.co", password: "p" }), "auth/login", "POST"],
  ["authApi.register", () => authApi.register({ email: "a@b.co", password: "password" }), "auth/register", "POST"],
  ["authApi.verify", () => authApi.verify({ email: "a@b.co", code: "123456" }), "auth/verify", "POST"],
  ["authApi.resendCode", () => authApi.resendCode({ email: "a@b.co" }), "auth/resend", "POST"],
  ["authApi.checkPassword", () => authApi.checkPassword({ email: "a@b.co" }), "auth/password/check", "POST"],
  ["authApi.resetPassword", () => authApi.resetPassword({ email: "a@b.co", password: "Passw0rd!", code: "123456" }), "auth/password/reset", "POST"],
  ["authApi.logout", () => authApi.logout(), "auth/logout", "POST"],

  ["usersApi.getMyStats", () => usersApi.getMyStats(), "users/me/stats", "GET"],
  ["usersApi.getMyBadges", () => usersApi.getMyBadges(), "users/me/badges", "GET"],
  ["usersApi.getMyEvents", () => usersApi.getMyEvents(0, 15), "users/me/events", "GET"],
  ["usersApi.getMyClubs", () => usersApi.getMyClubs(0, 15), "users/me/clubs", "GET"],

  ["eventsApi.getEventStatus", () => eventsApi.getEventStatus("EV1"), "events/[eventId]/status", "GET"],
  ["eventsApi.getPostFees", () => eventsApi.getPostFees("EV1"), "events/[eventId]/fees", "GET"],
  ["eventsApi.getPaymentSheet", () => eventsApi.getPaymentSheet("EV1"), "events/[eventId]/payment-sheet", "POST"],
  ["eventsApi.getEventTickets", () => eventsApi.getEventTickets("EV1"), "events/[eventId]/tickets", "GET"],
  ["eventsApi.getTicketCartFees", () => eventsApi.getTicketCartFees({ postId: "EV1", ...cart }), "events/[eventId]/cart/fees", "POST", cart],
  ["eventsApi.joinWithTicketCart", () => eventsApi.joinWithTicketCart({ postId: "EV1", ...cart }), "events/[eventId]/cart/join", "POST", cart],
  ["eventsApi.getTicketCartPaymentSheet", () => eventsApi.getTicketCartPaymentSheet({ postId: "EV1", ...cart }), "events/[eventId]/cart/payment-sheet", "POST", cart],
  ["eventsApi.releaseCheckoutHold", () => eventsApi.releaseCheckoutHold("EV1", "pi_1"), "events/[eventId]/cart/hold", "DELETE"],
  ["eventsApi.confirmArrival", () => eventsApi.confirmArrival({ postId: "EV1", latitude: 1, longitude: 2 }), "events/[eventId]/arrival", "POST", { latitude: 1, longitude: 2 }],
  ["eventsApi.startOrEndEvent", () => eventsApi.startOrEndEvent({ postId: "EV1", action: "START" }), "events/[eventId]/start-or-end", "POST", { action: "START" }],
  ["eventsApi.deleteEvent", () => eventsApi.deleteEvent("EV1"), "events/[eventId]", "DELETE"],
  ["eventsApi.hideEvent", () => eventsApi.hideEvent("EV1", true), "events/[eventId]/hide", "POST", { hide: true }],
  ["eventsApi.updateChatPermissions", () => eventsApi.updateChatPermissions({ postId: "EV1", isRestricted: true }), "events/[eventId]/chat-permissions", "PATCH", { isRestricted: true }],

  ["participationApi.join event", () => participationApi.join({ type: "event", id: "EV1" }), "events/[eventId]/join", "POST"],
  ["participationApi.leave event", () => participationApi.leave({ type: "event", id: "EV1" }), "events/[eventId]/leave", "POST"],
  ["participationApi.cancelJoin event", () => participationApi.cancelJoin({ id: "EV1" }), "events/[eventId]/cancel-join", "POST"],
  ["participationApi.join club", () => participationApi.join({ type: "club", id: "CL1" }), "clubs/[clubId]/join", "POST"],
  ["participationApi.leave club", () => participationApi.leave({ type: "club", id: "CL1" }), "clubs/[clubId]/leave", "POST"],
  ["participationApi.cancelJoin club", () => participationApi.cancelJoin({ type: "club", id: "CL1" }), "clubs/[clubId]/cancel-join", "POST"],

  ["clubsApi.getClubEvents", () => clubsApi.getClubEvents("CL1", 0, 15), "clubs/[clubId]/events", "GET"],
  ["clubsApi.getClubStatus", () => clubsApi.getClubStatus("CL1"), "clubs/[clubId]/status", "GET"],
  ["clubsApi.getClubMembership", () => clubsApi.getClubMembership("CL1"), "clubs/[clubId]/membership", "GET"],
  ["clubsApi.getClubTierFees", () => clubsApi.getClubTierFees("CL1", "TI1"), "clubs/[clubId]/tiers/[tierId]/fees", "GET"],
  ["clubsApi.subscribeToTier", () => clubsApi.subscribeToTier({ clubId: "CL1", tierId: "TI1", timing: "IMMEDIATE" }), "clubs/[clubId]/subscription", "POST", { tierId: "TI1", timing: "IMMEDIATE" }],
  ["clubsApi.updateSubscriptionCard", () => clubsApi.updateSubscriptionCard({ clubId: "CL1" }), "clubs/[clubId]/subscription/card", "POST"],
  ["clubsApi.retrySubscriptionPayment", () => clubsApi.retrySubscriptionPayment({ clubId: "CL1" }), "clubs/[clubId]/subscription/retry-payment", "POST"],
  ["clubsApi.cancelPendingTierSwitch", () => clubsApi.cancelPendingTierSwitch({ clubId: "CL1" }), "clubs/[clubId]/subscription/pending-tier", "DELETE"],
  ["clubsApi.resolvePriceChange", () => clubsApi.resolvePriceChange({ clubId: "CL1", tierId: "TI1", decision: "accept" }), "clubs/[clubId]/tiers/[tierId]/price-change", "POST", { decision: "accept" }],

  ["placesApi.suggest", () => placesApi.suggest({ query: "sof", mode: "cities" }), "places/suggest", "GET"],
  ["placesApi.resolve", () => placesApi.resolve({ id: "ChIJ1", mode: "cities" }), "places/resolve", "GET"],
  ["placesApi.reverse", () => placesApi.reverse({ latitude: 42.6977, longitude: 23.3219 }), "places/reverse", "GET"],

  // The map's region search (ticket 2.7).
  ["mapApi.events", () => mapApi.events({ region: REGION, page: 0, size: 30 }), "map/events", "GET"],

  // Which of an author's links lead off Togeda (ticket 5.3).
  [
    "linksApi.checkOffPlatform",
    () => linksApi.checkOffPlatform({ links: ["https://t.me/abc"] }),
    "links/off-platform",
    "POST",
    { links: ["https://t.me/abc"] },
  ],

  ["uploadsApi.uploadPhoto", () => uploadsApi.uploadPhoto(new FormData()), "uploads/presign", "POST"],
  ["mediaApi.photo", () => mediaApi.photo(PHOTO_URL), "media/photo", "GET"],

  ["blockedApi.getCase", () => blockedApi.getCase(), "blocked/case", "GET"],
  ["blockedApi.appeal", () => blockedApi.appeal({ text: "please" }), "blocked/appeal", "POST", { text: "please" }],

  // Settings (ticket 1.10). The password route calls Cognito, not the backend: see its own file.
  ["usersApi.changePassword", () => usersApi.changePassword({ currentPassword: "old-one", newPassword: "Passw0rd!x" }), "users/me/password", "POST", { currentPassword: "old-one", newPassword: "Passw0rd!x" }],
  ["usersApi.updatePrivacy", () => usersApi.updatePrivacy({ eventsVisibleToFriendsOnly: true, clubsVisibleToFriendsOnly: false }), "users/me/privacy", "PATCH", { eventsVisibleToFriendsOnly: true, clubsVisibleToFriendsOnly: false }],
  ["usersApi.getBlockedUsers", () => usersApi.getBlockedUsers(0, 15), "users/me/blocked", "GET"],
  ["usersApi.unblockUser", () => usersApi.unblockUser("US1"), "users/me/blocked/[userId]", "DELETE"],
  ["usersApi.getSavedEvents", () => usersApi.getSavedEvents(0, 15), "users/me/saved", "GET"],
  ["usersApi.getMemberships", () => usersApi.getMemberships(0, 30), "users/me/memberships", "GET"],
  ["usersApi.deleteAccount", () => usersApi.deleteAccount({ confirmation: "Martin Delete", feedback: "" }), "users/me/delete", "POST", { confirmation: "Martin Delete", feedback: "" }],
  ["usersApi.saveProfileEdits", () => usersApi.saveProfileEdits(profileEdits), "users/me", "PATCH", profileEdits],
  // Somebody else's profile (ticket 1.9)
  ["userProfileApi.get", () => userProfileApi.get("US1"), "users/[userId]", "GET"],
  ["userProfileApi.stats", () => userProfileApi.stats("US1"), "users/[userId]/stats", "GET"],
  ["userProfileApi.badges", () => userProfileApi.badges("US1"), "users/[userId]/badges", "GET"],
  ["userProfileApi.events", () => userProfileApi.events("US1", 0, 15), "users/[userId]/events", "GET"],
  ["userProfileApi.clubs", () => userProfileApi.clubs("US1", 0, 15), "users/[userId]/clubs", "GET"],
  ["userProfileApi.friendship", () => userProfileApi.friendship("US1", "send"), "users/[userId]/friendship", "POST", { action: "send" }],
  ["userProfileApi.unfriend", () => userProfileApi.unfriend("US1", "friendship"), "users/[userId]/friendship", "DELETE"],
  ["userProfileApi.block", () => userProfileApi.block("US1"), "users/[userId]/block", "POST", {}],
  // Reports (ticket 2.5)
  ["reportsApi.send", () => reportsApi.send({ kind: "user", id: "US1", reason: "in-person", option: "hurt", comment: "pushed me" }), "reports/[kind]/[id]", "POST", { reason: "in-person", option: "hurt", comment: "pushed me" }],
  ["usersApi.updateBirthday", () => usersApi.updateBirthday({ birthDate: "1990-03-05" }), "users/me/birthday", "PATCH", { birthDate: "1990-03-05" }],
  // The Home feeds (ticket 2.1)
  ["feedApi.events", () => feedApi.events(0, 15, where), "events", "GET"],
  ["feedApi.clubs", () => feedApi.clubs(0, 30, where), "clubs", "GET"],
  ["feedApi.activity", () => feedApi.activity(0, 30), "users/me/activity", "GET"],
  ["eventsApi.saveEvent", () => eventsApi.saveEvent("EV1", true), "events/[eventId]/save", "POST", { save: true }],
  // Search (ticket 2.6)
  ["searchApi.events", () => searchApi.events("ada", 0, 15), "search/events", "GET"],
  ["searchApi.people", () => searchApi.people("ada", 0, 15), "search/people", "GET"],
  ["searchApi.clubs", () => searchApi.clubs("ada", 0, 15), "search/clubs", "GET"],
  ["searchApi.recent", () => searchApi.recent("event", "EV1"), "search/recents/[kind]/[id]", "GET"],

  // The event's people (ticket 3.3)
  ["eventPeopleApi.participants", () => eventPeopleApi.participants("EV1", { page: 0, size: 15, tab: "all" }), "events/[eventId]/participants", "GET"],
  ["eventPeopleApi.joinRequests", () => eventPeopleApi.joinRequests("EV1", 0, 15), "events/[eventId]/requests", "GET"],
  ["eventPeopleApi.waitlist", () => eventPeopleApi.waitlist("EV1", 0, 15), "events/[eventId]/waitlist", "GET"],
  ["eventPeopleApi.setArrival", () => eventPeopleApi.setArrival("EV1", "US1", "ARRIVED"), "events/[eventId]/participants/[userId]/status", "POST", { status: "ARRIVED" }],
  ["eventPeopleApi.checkIn", () => eventPeopleApi.checkIn("EV1", "US1", { tickets: [{ ticketId: "t1", arrivedQuantity: 2 }] }), "events/[eventId]/participants/[userId]/check-in", "POST", { tickets: [{ ticketId: "t1", arrivedQuantity: 2 }] }],
  ["eventPeopleApi.addCoHost", () => eventPeopleApi.addCoHost("EV1", "US1"), "events/[eventId]/participants/[userId]/co-host", "POST"],
  ["eventPeopleApi.removeCoHost", () => eventPeopleApi.removeCoHost("EV1", "US1"), "events/[eventId]/participants/[userId]/co-host", "DELETE"],
  ["eventPeopleApi.remove", () => eventPeopleApi.remove("EV1", "US1", false), "events/[eventId]/participants/[userId]", "DELETE"],
  ["eventPeopleApi.refund", () => eventPeopleApi.refund("EV1", "US1", true), "events/[eventId]/participants/[userId]/refund", "POST", { ban: true }],
  ["eventPeopleApi.decideRequest", () => eventPeopleApi.decideRequest("EV1", "US1", "ACCEPT"), "events/[eventId]/requests/[userId]", "POST", { action: "ACCEPT" }],
  ["eventPeopleApi.applyNoShows", () => eventPeopleApi.applyNoShows("EV1"), "events/[eventId]/no-shows", "POST"],

  // The banned lists (ticket 3.4). One client serves both scopes, so each is listed once per scope.
  ["bansApi.list (event)", () => bansApi.list("event", "EV1", 0, 20), "events/[eventId]/bans", "GET"],
  ["bansApi.unban (event)", () => bansApi.unban("event", "EV1", "US1"), "events/[eventId]/bans/[userId]", "DELETE"],
  ["bansApi.list (club)", () => bansApi.list("club", "CL1", 0, 20), "clubs/[clubId]/bans", "GET"],
  ["bansApi.unban (club)", () => bansApi.unban("club", "CL1", "US1"), "clubs/[clubId]/bans/[userId]", "DELETE"],
  // The club's people (ticket 4.2). Every write answers SuccessDto, forwarded by its route.
  ["clubPeopleApi.members", () => clubPeopleApi.members("CL1", { page: 0, size: 30, tab: "all" }), "clubs/[clubId]/members", "GET"],
  ["clubPeopleApi.requests", () => clubPeopleApi.requests("CL1", 0, 30), "clubs/[clubId]/requests", "GET"],
  ["clubPeopleApi.decideRequest", () => clubPeopleApi.decideRequest("CL1", "US1", "ACCEPT"), "clubs/[clubId]/requests/[userId]", "POST", { action: "ACCEPT" }],
  ["clubPeopleApi.addAdmin", () => clubPeopleApi.addAdmin("CL1", "US1"), "clubs/[clubId]/members/[userId]/admin", "POST"],
  ["clubPeopleApi.removeAdmin", () => clubPeopleApi.removeAdmin("CL1", "US1"), "clubs/[clubId]/members/[userId]/admin", "DELETE"],
  ["clubPeopleApi.assignTier", () => clubPeopleApi.assignTier("CL1", "US1", "TI1"), "clubs/[clubId]/members/[userId]/tier", "PUT", { tierId: "TI1" }],
  ["clubPeopleApi.remove", () => clubPeopleApi.remove("CL1", "US1", true), "clubs/[clubId]/members/[userId]", "DELETE"],
  // Reviews (ticket 3.6)
  ["reviewsApi.finish", () => reviewsApi.finish("EV1", { value: 4, likes: [] }), "events/[eventId]/review", "POST", { value: 4, likes: [] }],
  ["reviewsApi.reputation", () => reviewsApi.reputation("US1"), "users/[userId]/reputation", "GET"],
  ["reviewsApi.likes", () => reviewsApi.likes("US1", 0, 15), "users/[userId]/likes", "GET"],
  ["reviewsApi.ratings", () => reviewsApi.ratings("US1", 0, 15), "users/[userId]/ratings", "GET"],
];

/** The request a client call sends, with the test ids turned back into the route's [segments]. */
async function sent(call: () => Promise<unknown>) {
  const fetchMock = vi.fn(async (..._args: [string, RequestInit?]) => new Response("{}", { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  await call();
  const [url, init] = fetchMock.mock.calls[0] ?? ["", undefined];
  const [path = "", query] = url.split("?");
  const route = path
    .replace(/^\/api\//, "")
    .replace(/^events\/EV1/, "events/[eventId]")
    // A person inside an event: /participants/US1 and /requests/US1 (3.3), /bans/US1 (3.4).
    .replace(/\/(participants|requests|bans|members)\/US1/, "/$1/[userId]")
    .replace(/^clubs\/CL1/, "clubs/[clubId]")
    .replace("/tiers/TI1", "/tiers/[tierId]")
    .replace(/^users\/me\/blocked\/US1$/, "users/me/blocked/[userId]")
    .replace(/^reports\/(event|club|user)\/[^/]+$/, "reports/[kind]/[id]")
    .replace(/^search\/recents\/(event|club|user)\/[^/]+$/, "search/recents/[kind]/[id]")
    // `me` is a static segment, so it is never this one: only a real id reaches [userId].
    .replace(/^users\/US1/, "users/[userId]");
  const body: unknown = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
  return { route, query, method: init?.method ?? "GET", body };
}

function routeFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return routeFiles(path);
    return name === "route.ts" ? [relative(API, dir)] : [];
  });
}

afterEach(() => vi.unstubAllGlobals());

describe("the /api routes and their browser clients", () => {
  it.each(calls)("%s reaches its route", async (_, call, route, method, body) => {
    const request = await sent(call);
    expect(request.route).toBe(route);
    expect(request.method).toBe(method);
    if (body !== undefined) expect(request.body).toEqual(body);

    const file = join(API, route, "route.ts");
    expect(existsSync(file), `${route}/route.ts`).toBe(true);
    expect(readFileSync(file, "utf8")).toContain(`export const ${method} = defineRoute(`);
  });

  it("puts the checkout in the hold's query, not the event", async () => {
    expect((await sent(() => eventsApi.releaseCheckoutHold("EV1", "pi_1"))).query).toBe("paymentIntentId=pi_1");
    expect((await sent(() => eventsApi.releaseCheckoutHold("EV1"))).query).toBeUndefined();
  });

  it("sends a place search's bias and session token in its query", async () => {
    const token = "8a1f6f8e-5a4e-4a62-9f1a-6b0f0a2e3d4c";
    const search = { query: "sof ia", mode: "cities" as const, bias: { latitude: 42.6977, longitude: 23.3219 }, sessionToken: token };
    expect((await sent(() => placesApi.suggest(search))).query).toBe(
      `q=sof%20ia&mode=cities&lat=42.6977&lon=23.3219&sessionToken=${token}`,
    );
    expect((await sent(() => placesApi.suggest({ query: "sof", mode: "places" }))).query).toBe("q=sof&mode=places");
  });

  it("sends the map's region and page in its query", async () => {
    expect((await sent(() => mapApi.events({ region: REGION, page: 2, size: 50 }))).query).toBe(
      "lat=42.6977&lon=23.3219&latSpan=0.2&lonSpan=0.2&page=2&size=50",
    );
  });

  it("encodes ids in the path", async () => {
    const fetchMock = vi.fn(async (..._args: [string, RequestInit?]) => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await eventsApi.getEventStatus("a/b?c");
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/events/a%2Fb%3Fc/status");
  });

  it("has a client call for every route", () => {
    const reached = new Set(calls.map(([, , route]) => route));
    expect(routeFiles(API).filter((route) => !reached.has(route))).toEqual([]);
  });
});

// What a feed row is allowed to carry (web-rules rule 6) and SPEC rules 12, 19, 24. The DTOs here
// are deliberately full, so a field that should not travel would show up as a leak.
import { describe, expect, it } from "vitest";
import type { Activity, Club, ClubTier, MiniUser, Post } from "~/lib/api/types";
import { toFeedActivity, toFeedClub, toFeedEvent } from "./dto";

const ME = "US-me";

const person = (id: string, firstName: string, over: Partial<MiniUser> = {}): MiniUser => ({
  id,
  firstName,
  lastName: "Lovelace",
  birthDate: "1990-03-05",
  occupation: "Developer",
  profilePhotos: [`https://photos/${id}.jpg`],
  location: { name: "Sofia", latitude: 42.69, longitude: 23.32, address: "Home 1" },
  userRole: "NORMAL",
  ...over,
});

const post = (over: Partial<Post> = {}): Post => ({
  id: "EV1",
  title: "Padel at nine",
  status: "NOT_STARTED",
  currentUserStatus: "NOT_PARTICIPATING",
  accessibility: "PUBLIC",
  askToJoin: false,
  blockedForCurrentUser: false,
  needsLocationalConfirmation: false,
  savedByCurrentUser: false,
  participantsCount: 4,
  payment: 0,
  createdAt: "2026-12-01T10:00:00Z",
  images: ["https://photos/ev1-a.jpg", "https://photos/ev1-b.jpg"],
  interests: [],
  owner: person("US1", "Ada"),
  location: { name: "Padel Club", latitude: 42.6977, longitude: 23.3219, city: "Sofia", country: "Bulgaria", address: "9 Court St" },
  description: "Bring your own racket",
  chatRoomId: "CH1",
  rating: 4.5,
  ...over,
});

const club = (over: Partial<Club> = {}): Club => ({
  id: "CL1",
  title: "Sofia Padel",
  accessibility: "PUBLIC",
  askToJoin: false,
  blockedForCurrentUser: false,
  currentUserStatus: "NOT_PARTICIPATING",
  createdAt: "2026-11-01T10:00:00Z",
  images: ["https://photos/cl1.jpg"],
  interests: [],
  location: { name: "Padel Club", latitude: 42.6977, longitude: 23.3219, city: "Sofia", country: "Bulgaria" },
  membersCount: 120,
  memories: ["https://photos/memory.jpg"],
  owner: person("US1", "Ada"),
  permissions: "ALL",
  previewMembers: [person("US2", "Grace"), person("US3", "Alan"), person("US4", "Edsger")],
  description: "The club",
  ...over,
});

describe("an event row", () => {
  it("carries the finished labels and the first photo, and nothing the card does not draw", () => {
    const row = toFeedEvent(post({ payment: 20, toPayment: 50 }), ME);

    expect(row).toEqual({
      id: "EV1",
      title: "Padel at nine",
      status: "NOT_STARTED",
      currentUserStatus: "NOT_PARTICIPATING",
      accessibility: "PUBLIC",
      askToJoin: false,
      needsLocationalConfirmation: false,
      savedByCurrentUser: false,
      participantsCount: 4,
      image: "https://photos/ev1-a.jpg",
      owner: { id: "US1", firstName: "Ada", lastName: "Lovelace", photo: "https://photos/US1.jpg", role: "NORMAL" },
      isOwner: false,
      price: "€20 – €50",
      place: "Sofia, Bulgaria",
      hasTierLimit: false,
      coords: { latitude: 42.6977, longitude: 23.3219 },
    });
  });

  it("leaves the description, the other photos, the chat room and the owner's details behind", () => {
    const row = JSON.stringify(toFeedEvent(post(), ME));

    expect(row).not.toContain("Bring your own racket");
    expect(row).not.toContain("ev1-b.jpg");
    expect(row).not.toContain("CH1");
    expect(row).not.toContain("1990-03-05");
    expect(row).not.toContain("Developer");
    expect(row).not.toContain("Home 1");
    expect(row).not.toContain("9 Court St");
  });

  it("withholds the coordinates from someone outside an ask-to-join event", () => {
    expect(toFeedEvent(post({ askToJoin: true }), ME).coords).toBeUndefined();
    expect(toFeedEvent(post({ askToJoin: true, currentUserStatus: "IN_QUEUE" }), ME).coords).toBeUndefined();
    expect(JSON.stringify(toFeedEvent(post({ askToJoin: true }), ME))).not.toContain("42.6977");
  });

  it("sends them once that person is in", () => {
    expect(toFeedEvent(post({ askToJoin: true, currentUserStatus: "PARTICIPATING" }), ME).coords).toEqual({
      latitude: 42.6977,
      longitude: 23.3219,
    });
  });

  it("says Free, and marks a tier limit", () => {
    const tier: ClubTier = {
      id: "T1",
      name: "VIP",
      benefits: [],
      currencyCode: "EUR",
      discountPercentage: 0,
      isActive: true,
      isPickable: true,
      monthlyPrice: 10,
      sortOrder: 1,
      subscriberCount: 3,
    };

    expect(toFeedEvent(post(), ME).price).toBe("Free");
    expect(toFeedEvent(post({ requiredTiers: [] }), ME).hasTierLimit).toBe(false);
    expect(toFeedEvent(post({ requiredTiers: [tier] }), ME).hasTierLimit).toBe(true);
  });

  it("resolves the host on the server, so no viewer id is needed in the browser", () => {
    expect(toFeedEvent(post({ owner: person(ME, "Me") }), ME).isOwner).toBe(true);
    expect(toFeedEvent(post(), ME).isOwner).toBe(false);
  });

  it("gives an event with no photo a null image rather than failing", () => {
    expect(toFeedEvent(post({ images: [] }), ME).image).toBeNull();
  });

  it("keeps the host's role only for the seal", () => {
    expect(toFeedEvent(post({ owner: person("US1", "Ada", { userRole: "AMBASSADOR" }) }), ME).owner.role).toBe(
      "AMBASSADOR",
    );
  });
});

describe("a club row", () => {
  it("carries two avatars, the line that counts the rest, and the viewer's own standing", () => {
    const row = toFeedClub(club(), ME);

    expect(row.members.map((member) => member.firstName)).toEqual(["Grace", "Alan"]);
    expect(row.memberCountLabel).toBe("Grace, Alan and more");
    expect(row.place).toBe("Sofia, Bulgaria");
    expect(row.coords).toEqual({ latitude: 42.6977, longitude: 23.3219 });
    expect(row.status).toEqual({
      currentUserStatus: "NOT_PARTICIPATING",
      currentUserRole: "NORMAL",
      hasTiers: false,
      askToJoin: false,
      bannedForCurrentUser: false,
      subscriptionTierId: null,
      subscriptionTierName: null,
      subscriptionStatus: null,
      isOwner: false,
      membersCount: 120,
    });
  });

  it("leaves the description, the memories and the members' details behind", () => {
    const row = JSON.stringify(toFeedClub(club(), ME));

    expect(row).not.toContain("The club");
    expect(row).not.toContain("memory.jpg");
    expect(row).not.toContain("1990-03-05");
    expect(row).not.toContain("Edsger");
  });

  it("reports the viewer's subscription for the tier manager", () => {
    const row = toFeedClub(
      club({
        hasTiers: true,
        currentUserStatus: "PARTICIPATING",
        currentUserRole: "MEMBER",
        currentUserSubscription: { id: "SUB1", tierId: "T1", tierName: "VIP", status: "ACTIVE" },
      }),
      ME,
    );

    expect(row.status.subscriptionTierId).toBe("T1");
    expect(row.status.subscriptionTierName).toBe("VIP");
    expect(row.status.subscriptionStatus).toBe("ACTIVE");
    expect(row.hasTiers).toBe(true);
  });

  it("resolves the owner on the server", () => {
    expect(toFeedClub(club({ owner: person(ME, "Me") }), ME).isOwner).toBe(true);
    expect(toFeedClub(club({ owner: person(ME, "Me") }), ME).status.isOwner).toBe(true);
  });
});

const activity = (over: Partial<Activity> = {}): Activity => ({
  id: 7,
  activityType: "JOINED_EVENT",
  createdDate: "2026-12-19T10:00:00Z",
  user: person("US9", "Grace"),
  ...over,
});

describe("a friend's row", () => {
  it("draws the event it is about, with its id as a string for the list's keys", () => {
    const row = toFeedActivity(activity({ post: post() }), ME);

    expect(row?.id).toBe("7");
    expect(row?.kind).toBe("event");
    expect(row?.type).toBe("JOINED_EVENT");
    expect(row?.actor.firstName).toBe("Grace");
  });

  it("draws the club it is about", () => {
    const row = toFeedActivity(activity({ activityType: "CREATED_CLUB", club: club() }), ME);

    expect(row?.kind).toBe("club");
    expect(row?.type).toBe("CREATED_CLUB");
  });

  it("is dropped when the backend sent neither", () => {
    expect(toFeedActivity(activity(), ME)).toBeNull();
  });

  it("believes what was sent about the card and the activity type about the words, as iOS does", () => {
    const row = toFeedActivity(activity({ activityType: "JOINED_CLUB", post: post() }), ME);

    expect(row?.kind).toBe("event");
    expect(row?.type).toBe("JOINED_CLUB");
  });
});

// Captured from the test backend on 2026-12-18: the spec marks these three optional, and the
// backend answers with an explicit null rather than leaving them out.
describe("a field the backend sends as null", () => {
  it("is left out, so no card draws a limit, a date or a photo that isn't there", () => {
    const row = {
      ...post(),
      maximumPeople: null,
      fromDate: null,
      toDate: null,
      owner: person("US-1", "Ana", { profilePhotos: [] }),
    } as unknown as Post;

    const event = toFeedEvent(row, ME);

    expect("maximumPeople" in event).toBe(false);
    expect("fromDate" in event).toBe(false);
    expect("toDate" in event).toBe(false);
    expect("photo" in event.owner).toBe(false);
  });
});

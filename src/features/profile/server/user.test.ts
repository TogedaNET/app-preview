import { describe, expect, it } from "vitest";
import { getPublicProfile } from "./user";
import type { TogedaApi } from "~/lib/api";
import type { UserInfo } from "~/lib/api/types";

/**
 * A full `UserInfoDto` as the backend sends it — private fields included, because the point of
 * these tests is that they do not come back out.
 */
function dto(over: Partial<UserInfo> = {}): UserInfo {
  return {
    id: "US1",
    email: "ada@example.com",
    subToEmail: true,
    firstName: "Ada",
    lastName: "Lovelace",
    gender: "FEMALE",
    userRole: "NORMAL",
    birthDate: "1990-03-05",
    visibleGender: true,
    location: {
      name: "London, UK",
      address: "12 Private Road",
      city: "London",
      state: "England",
      country: "UK",
      latitude: 51.5007,
      longitude: -0.1246,
    },
    occupation: "Developer",
    profilePhotos: ["https://example.com/a.jpg"],
    stripeAccountId: "acct_123",
    interests: [],
    phoneNumber: "+447700900000",
    verifiedPhone: true,
    verifiedEmail: true,
    chatRoomId: "CR1",
    createdDate: "2024-01-01T00:00:00Z",
    details: { bio: "Hi", instagram: "ada", linkedin: null, tiktok: null, x: null },
    participatedPostsCount: 12,
    friendsCount: 40,
    currentFriendshipStatus: "NOT_FRIENDS",
    isDeleted: false,
    eventsVisibleToFriendsOnly: false,
    clubsVisibleToFriendsOnly: false,
    ...over,
  } as UserInfo;
}

const apiFor = (user: UserInfo) =>
  ({ users: { getUserInfo: async () => user } }) as unknown as TogedaApi;

const visible = async (over: Partial<UserInfo> = {}) => {
  const answer = await getPublicProfile(apiFor(dto(over)), "US1");
  if (answer.state !== "visible") throw new Error(`expected visible, got ${answer.state}`);
  return answer;
};

describe("getPublicProfile: what reaches the browser", () => {
  it("keeps what the screen draws", async () => {
    const { user } = await visible();
    expect(user.firstName).toBe("Ada");
    expect(user.occupation).toBe("Developer");
    expect(user.profilePhotos).toEqual(["https://example.com/a.jpg"]);
    expect(user.friendsCount).toBe(40);
    expect(user.participatedPostsCount).toBe(12);
  });

  // The fields that would be a privacy leak. Named one by one so that adding a field to the
  // backend's DTO cannot quietly widen what the browser gets.
  it.each([
    "email",
    "phoneNumber",
    "stripeAccountId",
    "subToEmail",
    "verifiedPhone",
    "verifiedEmail",
    "chatRoomId",
    "createdDate",
    "birthDate",
    "isDeleted",
    "eventsVisibleToFriendsOnly",
    "clubsVisibleToFriendsOnly",
  ])("never sends %s", async (field) => {
    const { user } = await visible();
    expect(user).not.toHaveProperty(field);
  });

  it("sends the age, not the date of birth", async () => {
    const { user } = await visible();
    expect(user.age).toBeGreaterThan(30);
    expect(JSON.stringify(user)).not.toContain("1990");
  });

  it("sends the place name but not where they live", async () => {
    const { user } = await visible();
    expect(user.location).toEqual({ name: "London, UK" });
    const json = JSON.stringify(user);
    expect(json).not.toContain("51.5");
    expect(json).not.toContain("Private Road");
  });

  // All four, not only Instagram: iOS passes one flag, `showInstagram: isCurrentUser || isFriend`
  // (`UserProfileView.swift:389`), and `AboutTab.swift` gates Instagram, TikTok, X and LinkedIn on
  // it (`:72`, `:94`, `:116`, `:138`), blurring each and killing its link when it is false.
  const withAllFour = {
    details: { bio: "Hi", instagram: "ada", linkedin: "in/ada", tiktok: "ada", x: "ada" },
  } as Partial<UserInfo>;

  it("hides every social handle from someone who is not a friend", async () => {
    const { user } = await visible({ ...withAllFour, currentFriendshipStatus: "NOT_FRIENDS" });
    expect(user.details).not.toHaveProperty("instagram");
    expect(user.details).not.toHaveProperty("tiktok");
    expect(user.details).not.toHaveProperty("x");
    expect(user.details).not.toHaveProperty("linkedin");
    // And the values are gone from the payload, not merely undrawn.
    expect(JSON.stringify(user)).not.toContain("in/ada");
  });

  it("shows every social handle to a friend", async () => {
    const { user } = await visible({ ...withAllFour, currentFriendshipStatus: "FRIENDS" });
    expect(user.details.instagram).toBe("ada");
    expect(user.details.tiktok).toBe("ada");
    expect(user.details.x).toBe("ada");
    expect(user.details.linkedin).toBe("in/ada");
  });

  it("keeps the rest of the about fields for everyone", async () => {
    const { user } = await visible({ currentFriendshipStatus: "NOT_FRIENDS" });
    expect(user.details.bio).toBe("Hi");
  });

  it("drops the gender when the owner keeps it hidden", async () => {
    const { user } = await visible({ visibleGender: false, currentFriendshipStatus: "NOT_FRIENDS" });
    expect(user.gender).toBeNull();
    expect(user.visibleGender).toBe(false);
  });

  it("sends the gender when the owner shows it", async () => {
    const { user } = await visible({ visibleGender: true, currentFriendshipStatus: "NOT_FRIENDS" });
    expect(user.gender).toBe("FEMALE");
  });

  // The respond sheet picks its emoji from the pair of genders and ignores the toggle to do it
  // (`AcceptDenySheet.swift:17-41`), so the value has to travel for exactly this status.
  it("sends the gender on an incoming request even when hidden", async () => {
    const { user } = await visible({
      visibleGender: false,
      currentFriendshipStatus: "RECEIVED_FRIEND_REQUEST",
    });
    expect(user.gender).toBe("FEMALE");
  });
});

describe("getPublicProfile: which screen", () => {
  it("covers a profile you blocked", async () => {
    const answer = await getPublicProfile(apiFor(dto({ currentFriendshipStatus: "BLOCKED_BY_YOU" })), "US1");
    expect(answer).toEqual({ state: "covered", reason: "blockedByYou" });
  });

  it("covers a profile that blocked you", async () => {
    const answer = await getPublicProfile(apiFor(dto({ currentFriendshipStatus: "BLOCKED_YOU" })), "US1");
    expect(answer).toEqual({ state: "covered", reason: "blockedYou" });
  });

  it("covers a deleted account", async () => {
    const answer = await getPublicProfile(apiFor(dto({ isDeleted: true })), "US1");
    expect(answer).toEqual({ state: "covered", reason: "deleted" });
  });

  // iOS shows a banned profile to an administrator; the web has no admin surface, so it covers
  // them for everyone.
  it("covers an account banned from Togeda", async () => {
    const answer = await getPublicProfile(apiFor(dto({ userRole: "BLOCKED" })), "US1");
    expect(answer).toEqual({ state: "covered", reason: "bannedFromTogeda" });
  });

  // iOS's order: blocked wins over deleted, which wins over banned.
  it("prefers blocked over deleted and banned", async () => {
    const answer = await getPublicProfile(
      apiFor(dto({ currentFriendshipStatus: "BLOCKED_BY_YOU", isDeleted: true, userRole: "BLOCKED" })),
      "US1",
    );
    expect(answer).toEqual({ state: "covered", reason: "blockedByYou" });
  });

  it("prefers deleted over banned", async () => {
    const answer = await getPublicProfile(apiFor(dto({ isDeleted: true, userRole: "BLOCKED" })), "US1");
    expect(answer).toEqual({ state: "covered", reason: "deleted" });
  });

  // A covered answer must carry nothing about the person at all.
  it("sends nothing but the reason when covered", async () => {
    const answer = await getPublicProfile(apiFor(dto({ isDeleted: true })), "US1");
    expect(Object.keys(answer).sort()).toEqual(["reason", "state"]);
    expect(JSON.stringify(answer)).not.toContain("Ada");
  });
});

describe("getPublicProfile: the privacy locks", () => {
  it("locks nothing when the owner shares both", async () => {
    const answer = await visible();
    expect(answer.eventsLocked).toBe(false);
    expect(answer.clubsLocked).toBe(false);
  });

  it("locks events from a non-friend when the owner hides them", async () => {
    const answer = await visible({ eventsVisibleToFriendsOnly: true });
    expect(answer.eventsLocked).toBe(true);
    expect(answer.clubsLocked).toBe(false);
  });

  it("unlocks them for a friend", async () => {
    const answer = await visible({
      eventsVisibleToFriendsOnly: true,
      clubsVisibleToFriendsOnly: true,
      currentFriendshipStatus: "FRIENDS",
    });
    expect(answer.eventsLocked).toBe(false);
    expect(answer.clubsLocked).toBe(false);
  });

  it("locks the two independently", async () => {
    const answer = await visible({ clubsVisibleToFriendsOnly: true });
    expect(answer.eventsLocked).toBe(false);
    expect(answer.clubsLocked).toBe(true);
  });

  // iOS's rule is `flag && !isFriend && !isCurrentUser` (`UserProfileView.swift:91-93`, `:398`).
  // `/user/<own id>` redirects to `/profile`, so this is only reachable by typing a route
  // address — which is the case the gate exists for.
  it("does not lock the owner out of their own lists", async () => {
    const api = apiFor(dto({ eventsVisibleToFriendsOnly: true, clubsVisibleToFriendsOnly: true }));
    const answer = await getPublicProfile(api, "US1", "US1");
    if (answer.state !== "visible") throw new Error("expected visible");
    expect(answer.eventsLocked).toBe(false);
    expect(answer.clubsLocked).toBe(false);
    // And they see their own handles, as iOS's `isCurrentUser || isFriend` does.
    expect(answer.user.details).toHaveProperty("instagram");
  });

  it("still locks a stranger when a viewer id is given", async () => {
    const api = apiFor(dto({ eventsVisibleToFriendsOnly: true, clubsVisibleToFriendsOnly: true }));
    const answer = await getPublicProfile(api, "US1", "SOMEONE-ELSE");
    if (answer.state !== "visible") throw new Error("expected visible");
    expect(answer.eventsLocked).toBe(true);
    expect(answer.clubsLocked).toBe(true);
    expect(answer.user.details).not.toHaveProperty("instagram");
  });
});

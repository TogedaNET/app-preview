// The map's own shaper had no tests, and so it kept the trap `given` was written for: the backend
// sends an explicit null where the spec says a field may be absent, and the preview card then drew
// "14/null" where a participant count belongs.
import { describe, expect, it } from "vitest";
import type { MiniUser, Post } from "~/lib/api/types";
import { toMapEvent } from "./map-event";

const owner = (over: Partial<MiniUser> = {}): MiniUser => ({
  id: "US1",
  firstName: "Ada",
  lastName: "Lovelace",
  birthDate: "1990-03-05",
  occupation: "Developer",
  profilePhotos: ["https://photos/us1.jpg"],
  location: { name: "Sofia", latitude: 42.69, longitude: 23.32 },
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
  participantsCount: 14,
  payment: 0,
  createdAt: "2026-12-01T10:00:00Z",
  images: ["https://photos/ev1.jpg"],
  interests: [],
  owner: owner(),
  location: { name: "Padel Club", latitude: 42.6977, longitude: 23.3219, city: "Sofia", country: "Bulgaria" },
  description: "Bring your own racket",
  ...over,
});

describe("toMapEvent", () => {
  it("leaves out a count the backend sent as null, rather than carrying the null", () => {
    const shaped = toMapEvent(post({ maximumPeople: null as unknown as number }));
    expect(shaped.maximumPeople).toBeUndefined();
    expect("maximumPeople" in shaped).toBe(false);
  });

  it("leaves out dates the backend sent as null", () => {
    const shaped = toMapEvent(
      post({ fromDate: null as unknown as string, toDate: null as unknown as string }),
    );
    expect("fromDate" in shaped).toBe(false);
    expect("toDate" in shaped).toBe(false);
  });

  it("keeps the values that are really there", () => {
    const shaped = toMapEvent(post({ maximumPeople: 20, fromDate: "2027-08-01T18:00:00Z" }));
    expect(shaped.maximumPeople).toBe(20);
    expect(shaped.fromDate).toBe("2027-08-01T18:00:00Z");
    expect(shaped.participantsCount).toBe(14);
  });
});

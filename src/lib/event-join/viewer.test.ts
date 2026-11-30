import { describe, expect, it } from "vitest";
import type { Post } from "~/lib/api/types";
import { toEventViewer } from "./viewer";

const post = (over: Partial<Post> = {}): Post =>
  ({
    id: "e1",
    title: "Ticket test",
    accessibility: "PUBLIC",
    askToJoin: true,
    blockedForCurrentUser: false,
    createdAt: "2026-11-01T10:00:00Z",
    currentUserStatus: "NOT_PARTICIPATING",
    images: ["https://img/1.jpg"],
    interests: [],
    location: { name: "Secret Bar", address: "1 Main St", city: "Sofia", country: "Bulgaria", latitude: 42.69, longitude: 23.32 },
    needsLocationalConfirmation: false,
    owner: { id: "host", firstName: "B", lastName: "L", birthDate: "", occupation: "", profilePhotos: [], userRole: "NORMAL", location: { name: "", latitude: 0, longitude: 0 } },
    participantsCount: 2,
    payment: 5,
    savedByCurrentUser: false,
    status: "NOT_STARTED",
    requiredTiers: [
      { id: "b", sortOrder: 2 },
      { id: "a", sortOrder: 1 },
    ],
    ...over,
  }) as Post;

describe("toEventViewer", () => {
  it("hides an ask-to-join venue until the viewer is in", () => {
    expect(toEventViewer(post(), "me", false).venue).toBeNull();
    expect(toEventViewer(post({ currentUserStatus: "PARTICIPATING" }), "me", false).venue).toEqual({
      name: "Secret Bar",
      address: "1 Main St",
    });
    expect(toEventViewer(post({ askToJoin: false }), "me", false).venue?.name).toBe("Secret Bar");
    expect(toEventViewer(post(), "host", false).venue?.name).toBe("Secret Bar");
  });
  it("never sends coordinates, and sorts the required tiers", () => {
    const viewer = toEventViewer(post(), "me", false);
    expect(JSON.stringify(viewer)).not.toContain("42.69");
    expect(viewer.requiredTierIds).toEqual(["a", "b"]);
    expect(viewer.place).toBe("Sofia, Bulgaria");
  });
  it("marks the owner", () => {
    expect(toEventViewer(post(), "host", false).isOwner).toBe(true);
    expect(toEventViewer(post(), "me", false).isOwner).toBe(false);
  });
});

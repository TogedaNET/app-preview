import { describe, expect, it } from "vitest";
import type { ReceivedEventRating, ReceivedParticipationRating } from "~/lib/api/types";
import { hasComment, showsNoComments, toReceivedLike, toReceivedRating } from "./received";

const person = (id: string) => ({
  id,
  firstName: "Hana",
  lastName: "Ivanova",
  profilePhotos: ["https://example.com/a.jpg"],
  occupation: "Student",
  userRole: "NORMAL" as const,
  isDeleted: false,
});

const like = (comment?: string | null): ReceivedParticipationRating =>
  ({
    id: "l1",
    liked: true,
    ...(comment === undefined ? {} : { comment: comment ?? undefined }),
    userFrom: person("u1"),
    userTo: person("u2"),
  }) as ReceivedParticipationRating;

const rating = (comment?: string): ReceivedEventRating =>
  ({
    id: "r1",
    value: 4.5,
    ...(comment === undefined ? {} : { comment }),
    user: person("u1"),
    post: {
      id: "p1",
      title: "Sunset hike",
      images: ["https://example.com/p.jpg"],
      description: "Meet at the bridge",
      location: { name: "The bridge", latitude: 42.69, longitude: 23.32 },
    },
  }) as unknown as ReceivedEventRating;

describe("toReceivedLike (ReviewProfileView.swift:137)", () => {
  it("carries the person only when there is a comment to draw", () => {
    const row = toReceivedLike(like("You were great"));
    expect(row).toEqual({
      id: "l1",
      comment: "You were great",
      from: { id: "u1", firstName: "Hana", lastName: "Ivanova", photo: "https://example.com/a.jpg", userRole: "NORMAL" },
    });
  });

  it("sends an id and nothing else for a wordless like", () => {
    expect(toReceivedLike(like())).toEqual({ id: "l1", comment: null });
    expect(toReceivedLike(like("   "))).toEqual({ id: "l1", comment: null });
  });
});

describe("toReceivedRating (ReviewProfileView.swift:194)", () => {
  it("cuts the event down to the three things the tag draws", () => {
    const row = toReceivedRating(rating("Well organised"));
    expect(row).toMatchObject({
      id: "r1",
      comment: "Well organised",
      value: 4.5,
      event: { id: "p1", title: "Sunset hike", image: "https://example.com/p.jpg" },
    });
  });

  it("leaves the venue's coordinates and the description behind (web-rules rule 6)", () => {
    const row = toReceivedRating(rating("Well organised"));
    expect(JSON.stringify(row)).not.toContain("23.32");
    expect(JSON.stringify(row)).not.toContain("Meet at the bridge");
  });

  it("sends an id and nothing else for a wordless rating", () => {
    expect(toReceivedRating(rating())).toEqual({ id: "r1", comment: null });
  });
});

describe("showsNoComments (ReviewProfileView.swift:115-118)", () => {
  it("shows the empty state for a list that ended with nothing said", () => {
    expect(showsNoComments([], true)).toBe(true);
    expect(showsNoComments([{ comment: null }, { comment: null }], true)).toBe(true);
  });

  it("keeps quiet while there are more pages to come", () => {
    expect(showsNoComments([{ comment: null }], false)).toBe(false);
  });

  it("keeps quiet once any loaded row has a comment", () => {
    expect(showsNoComments([{ comment: null }, { comment: "hello" }], true)).toBe(false);
  });
});

describe("hasComment", () => {
  it("narrows a page to the rows that draw something", () => {
    const rows = [toReceivedLike(like("a")), toReceivedLike(like())];
    expect(rows.filter(hasComment)).toHaveLength(1);
  });
});

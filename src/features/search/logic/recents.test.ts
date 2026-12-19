// Cases from ios-port/search/SPEC.md rules 12–14: iOS has no tests for RecentSearchesViewModel.
import { describe, expect, it } from "vitest";
import type { RecentSnapshot } from "~/lib/app-api/types/search";
import type { ClubCardData, EventCardData } from "~/lib/app-api/types/users";
import type { SearchPerson } from "~/lib/app-api/types/search";
import {
  addRecent,
  clubRecent,
  eventRecent,
  personRecent,
  RECENTS_LIMIT,
  recentsKey,
  recentsSchema,
  removeRecent,
} from "./recents";

const item = (id: string, title = `Title ${id}`): RecentSnapshot => ({ id, title });

const list = (...ids: string[]): RecentSnapshot[] => ids.map((id) => item(id));

const ids = (rows: readonly RecentSnapshot[]) => rows.map((row) => row.id);

describe("recentsKey", () => {
  it("keeps one list per segment, all under the prefix sign-out clears", () => {
    expect(recentsKey("events")).toBe("togeda.recentSearches.events");
    expect(recentsKey("people")).toBe("togeda.recentSearches.people");
    expect(recentsKey("clubs")).toBe("togeda.recentSearches.clubs");
  });
});

describe("addRecent (rule 13)", () => {
  it("puts the newest first", () => {
    expect(ids(addRecent(list("a", "b"), item("c")))).toEqual(["c", "a", "b"]);
  });

  it("moves something already in the list to the front instead of duplicating it", () => {
    expect(ids(addRecent(list("a", "b", "c"), item("c")))).toEqual(["c", "a", "b"]);
  });

  it("refreshes what it knows about something re-added", () => {
    const refreshed = addRecent([{ id: "a", title: "Old name" }], { id: "a", title: "New name" });
    expect(refreshed).toEqual([{ id: "a", title: "New name" }]);
  });

  it("keeps ten per segment, dropping the oldest (rule 12)", () => {
    const ten = list("1", "2", "3", "4", "5", "6", "7", "8", "9", "10");
    const eleven = addRecent(ten, item("11"));
    expect(eleven).toHaveLength(RECENTS_LIMIT);
    expect(ids(eleven)).toEqual(["11", "1", "2", "3", "4", "5", "6", "7", "8", "9"]);
  });

  it("adds to an empty list", () => {
    expect(ids(addRecent([], item("a")))).toEqual(["a"]);
  });
});

describe("removeRecent (rule 16)", () => {
  it("takes one out and leaves the rest in order", () => {
    expect(ids(removeRecent(list("a", "b", "c"), "b"))).toEqual(["a", "c"]);
  });

  it("leaves the list alone when the id isn't in it", () => {
    expect(ids(removeRecent(list("a", "b"), "z"))).toEqual(["a", "b"]);
  });
});

describe("recentsSchema", () => {
  it("reads back a stored list", () => {
    const stored = [{ id: "a", title: "Padel", subtitle: "Ada Lovelace", image: "https://x/1.jpg" }];
    expect(recentsSchema.parse(stored)).toEqual(stored);
  });

  it("keeps a person's role", () => {
    expect(recentsSchema.parse([{ id: "a", title: "Ada Lovelace", userRole: "AMBASSADOR" }])).toEqual([
      { id: "a", title: "Ada Lovelace", userRole: "AMBASSADOR" },
    ]);
  });

  it("drops a row with no id or no title rather than drawing a blank one", () => {
    const rows = recentsSchema.parse([{ id: "a", title: "Padel" }, { id: "", title: "Padel" }, { id: "b" }, 7, null]);
    expect(ids(rows)).toEqual(["a"]);
  });

  it("drops a role it doesn't know, keeping the row", () => {
    expect(recentsSchema.parse([{ id: "a", title: "Ada", userRole: "WIZARD" }])).toEqual([]);
  });

  it("reads anything that isn't a list as empty", () => {
    expect(recentsSchema.parse({ id: "a" })).toEqual([]);
    expect(recentsSchema.parse("recents")).toEqual([]);
    expect(recentsSchema.parse(null)).toEqual([]);
  });

  it("caps a hand-edited store at ten", () => {
    const fifty = Array.from({ length: 50 }, (_, i) => ({ id: String(i), title: `Event ${i}` }));
    expect(recentsSchema.parse(fifty)).toHaveLength(RECENTS_LIMIT);
  });
});

describe("the snapshots a result makes when it is opened (rule 14)", () => {
  const event: EventCardData = {
    id: "e1",
    title: "Padel at eight",
    status: "NOT_STARTED",
    participantsCount: 3,
    image: "https://x/e.jpg",
    owner: { id: "u1", firstName: "Ada", lastName: "Lovelace" },
    location: { name: "Sofia, Bulgaria" },
  };

  it("takes an event's title, its host and its photo", () => {
    expect(eventRecent(event)).toEqual({
      id: "e1",
      title: "Padel at eight",
      subtitle: "Ada Lovelace",
      image: "https://x/e.jpg",
    });
  });

  it("leaves the image out when the event has none", () => {
    expect(eventRecent({ ...event, image: null })).toEqual({
      id: "e1",
      title: "Padel at eight",
      subtitle: "Ada Lovelace",
    });
  });

  it("takes a person's name, photo and role, and gives them no subtitle", () => {
    const person: SearchPerson = {
      id: "u1",
      firstName: "Ada",
      lastName: "Lovelace",
      userRole: "PARTNER",
      photo: "https://x/u.jpg",
    };
    expect(personRecent(person)).toEqual({
      id: "u1",
      title: "Ada Lovelace",
      userRole: "PARTNER",
      image: "https://x/u.jpg",
    });
  });

  it("leaves the image out when a person has no photo", () => {
    expect(personRecent({ id: "u1", firstName: "Ada", lastName: "Lovelace", userRole: "NORMAL" })).toEqual({
      id: "u1",
      title: "Ada Lovelace",
      userRole: "NORMAL",
    });
  });

  it("takes a club's title and photo, and gives it no subtitle", () => {
    const club: ClubCardData = {
      id: "c1",
      title: "Sofia Padel",
      accessibility: "PUBLIC",
      askToJoin: false,
      membersCount: 12,
      image: "https://x/c.jpg",
      owner: { id: "u1", firstName: "Ada", lastName: "Lovelace" },
      location: { name: "Sofia, Bulgaria" },
    };
    expect(clubRecent(club)).toEqual({ id: "c1", title: "Sofia Padel", image: "https://x/c.jpg" });
  });
});

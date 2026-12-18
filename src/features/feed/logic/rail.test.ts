// The right rail's "Your next events" (web-only, no iOS source: the cases come from the rule).
import { describe, expect, it } from "vitest";
import type { EventCardData } from "~/lib/app-api/types/users";
import { upcomingEvents } from "./rail";

const NOW = new Date(2026, 11, 20, 9, 0);

const event = (id: string, over: Partial<EventCardData> = {}): EventCardData => ({
  id,
  title: id,
  status: "NOT_STARTED",
  participantsCount: 1,
  image: null,
  owner: { id: "US1", firstName: "Ada", lastName: "Lovelace" },
  location: { name: "Sofia" },
  ...over,
});

const dated = (id: string, day: number, hour = 18) =>
  event(id, { fromDate: new Date(2026, 11, day, hour).toISOString() });

const ids = (list: EventCardData[]) => list.map((e) => e.id);

describe("your next events", () => {
  it("keeps what is still ahead, soonest first", () => {
    expect(ids(upcomingEvents([dated("c", 24), dated("a", 21), dated("b", 22)], NOW))).toEqual(["a", "b", "c"]);
  });

  it("leaves out what has already started or ended", () => {
    const list = [
      dated("past", 19),
      event("started", { status: "HAS_STARTED", fromDate: new Date(2026, 11, 22).toISOString() }),
      event("ended", { status: "HAS_ENDED", fromDate: new Date(2026, 11, 22).toISOString() }),
      dated("next", 22),
    ];
    expect(ids(upcomingEvents(list, NOW))).toEqual(["next"]);
  });

  it("leaves out an event with no date, which cannot be the next one", () => {
    expect(ids(upcomingEvents([event("anyday"), dated("next", 22)], NOW))).toEqual(["next"]);
  });

  it("shows at most three", () => {
    expect(ids(upcomingEvents([dated("a", 21), dated("b", 22), dated("c", 23), dated("d", 24)], NOW))).toEqual([
      "a",
      "b",
      "c",
    ]);
  });

  it("shows nothing when nothing is ahead", () => {
    expect(upcomingEvents([], NOW)).toEqual([]);
    expect(upcomingEvents([dated("past", 1)], NOW)).toEqual([]);
  });
});

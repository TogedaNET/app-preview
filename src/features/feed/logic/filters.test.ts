// iOS `UnitTests/FeedSortTests.swift` (4 cases) and `UnitTests/FeedFilterStoreTests.swift` (13),
// ported case for case with the same inputs and outcomes. The cases that only exist because of the
// web — the stored shape, the query string, the dot — follow at the bottom, from the spec.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ANY_DISTANCE } from "~/lib/app-api/schemas/feed";
import { STORAGE_KEYS } from "~/lib/storage/local";
import { clearStored } from "~/lib/storage/local";
import {
  applyFilters,
  applySaveChoice,
  categoryQuery,
  clampCustomEnd,
  defaultFilters,
  distanceLabel,
  type FeedFilters,
  filterSearch,
  forgetFilters,
  hasCustomFilter,
  interpret,
  MIN_CUSTOM_RANGE_MS,
  postSortBy,
  clubSortBy,
  readStoredFilters,
  rememberCaption,
  resetFilters,
  saveFilters,
  savedFilters,
  sortHint,
  sortLabel,
  sortOptions,
  timeRange,
  toStored,
} from "./filters";

/** A store that behaves like the browser's (the same stand-in `lib/storage/local.test.ts` uses). */
function fakeStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    key: (index: number) => [...map.keys()][index] ?? null,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
    clear: () => map.clear(),
  };
}

const NOW = new Date("2026-12-19T12:00:00.000Z");
const minutes = (n: number) => n * 60 * 1000;
const days = (n: number) => n * 24 * 60 * minutes(1);

beforeEach(() => {
  vi.stubGlobal("localStorage", fakeStorage());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** iOS's `changedEventsFilter()`: Trending, Today, 50 km, Social then Sport. */
function changedEventsFilter(): FeedFilters {
  return {
    ...defaultFilters(),
    sort: "trending",
    time: "Today",
    distance: 50,
    categories: ["Social", "Sport"],
  };
}

/** What a feed opens with: its saved filters, or the defaults (`FilterViewModel.init`). */
function opened(kind: "events" | "clubs", now = NOW): FeedFilters {
  return savedFilters(kind, now) ?? defaultFilters();
}

// =====================================================================================
// FeedSortTests
// =====================================================================================

describe("FeedSortTests (iOS)", () => {
  it("events default to Newest", () => {
    const filter = opened("events");

    expect(filter.sort).toBe("newest");
    expect(sortOptions("events")).toEqual(["trending", "newest", "location"]);
  });

  it("events reset returns to Newest", () => {
    const filter: FeedFilters = { ...opened("events"), sort: "trending" };

    expect(resetFilters().sort).toBe("newest");
    // The reset is a whole new set of defaults, so nothing of the changed one survives it.
    expect(filter.sort).toBe("trending");
  });

  it("clubs keep Newest", () => {
    const filter = opened("clubs");

    expect(filter.sort).toBe("newest");
    expect(sortOptions("clubs")).toEqual(["newest", "location"]);
  });

  it("sorts map to the server's sortBy", () => {
    expect(postSortBy("trending")).toBe("TRENDING");
    expect(postSortBy("newest")).toBe("NEARBY_NEWEST");
    expect(postSortBy("location")).toBe("LOCATION");

    expect(clubSortBy("newest")).toBe("CREATED_AT");
    expect(clubSortBy("location")).toBe("LOCATION");
  });
});

// =====================================================================================
// FeedFilterStoreTests
// =====================================================================================

describe("FeedFilterStoreTests (iOS)", () => {
  it("saves nothing by default", () => {
    expect(readStoredFilters("events")).toBeNull();
    expect(readStoredFilters("clubs")).toBeNull();

    const filter = opened("events");
    expect(filter.sort).toBe("newest");
    expect(filter.time).toBe("Anytime");
    expect(filter.distance).toBe(ANY_DISTANCE);
    expect(filter.categories).toEqual([]);
  });

  it("opens the next launch with the saved filter", () => {
    saveFilters("events", changedEventsFilter());

    const relaunched = opened("events");

    expect(relaunched.sort).toBe("trending");
    expect(relaunched.time).toBe("Today");
    expect(relaunched.distance).toBe(50);
    expect(relaunched.categories).toEqual(["Social", "Sport"]);
  });

  it("reads back a save equal to itself", () => {
    const saved = toStored(changedEventsFilter());
    saveFilters("events", changedEventsFilter());

    const relaunched = opened("events");

    expect(saved.customFrom).toBeNull();
    expect(saved.customTo).toBeNull();
    expect(toStored(relaunched)).toEqual(saved);
  });

  it("gives the feed its query", () => {
    const filters = changedEventsFilter();
    const applied = applyFilters("events", filters, NOW);
    const today = timeRange(filters, NOW);

    expect(applied.from).toBe(today.from?.toISOString());
    expect(applied.to).toBe(today.to?.toISOString());
    expect(categoryQuery(filters.categories)).toEqual(["social", "sport"]);
    expect(categoryQuery(defaultFilters().categories)).toBeUndefined();
  });

  it("saves events and clubs separately", () => {
    saveFilters("events", changedEventsFilter());

    const clubs = opened("clubs");
    expect(readStoredFilters("clubs")).toBeNull();
    expect(clubs.sort).toBe("newest");
    expect(clubs.distance).toBe(ANY_DISTANCE);

    saveFilters("clubs", { ...clubs, sort: "location" });

    expect(readStoredFilters("clubs")?.sort).toBe("location");
    expect(readStoredFilters("events")?.sort).toBe("trending");
  });

  it("saves nothing for the friends feed", () => {
    // iOS asks `FeedFilterStore` for a `.friends` key and gets nil. Here the friends feed is not a
    // `FeedKind` at all, so there is no call to make and no key to collide with.
    expect(Object.keys(STORAGE_KEYS).filter((name) => name.startsWith("feedFilters"))).toEqual([
      "feedFiltersEvents",
      "feedFiltersClubs",
    ]);
  });

  it("clubs ignore a sort they don't offer", () => {
    saveFilters("clubs", { ...defaultFilters(), sort: "trending" });

    expect(opened("clubs").sort).toBe("newest");
  });

  it("keeps a custom range that is still to come", () => {
    const from = new Date(NOW.getTime() + days(1));
    const to = new Date(NOW.getTime() + days(3));
    saveFilters("events", {
      ...defaultFilters(),
      time: "Custom",
      customFrom: from.toISOString(),
      customTo: to.toISOString(),
    });

    const relaunched = opened("events");

    expect(relaunched.time).toBe("Custom");
    expect(relaunched.customFrom).toBe(from.toISOString());
    expect(relaunched.customTo).toBe(to.toISOString());
    const applied = applyFilters("events", relaunched, NOW);
    expect(applied.from).toBe(from.toISOString());
    expect(applied.to).toBe(to.toISOString());
  });

  it("falls back to Anytime once a custom range has ended", () => {
    saveFilters("events", {
      ...defaultFilters(),
      time: "Custom",
      customFrom: new Date(NOW.getTime() - days(2)).toISOString(),
      customTo: new Date(NOW.getTime() - days(1)).toISOString(),
    });

    const relaunched = opened("events");
    expect(relaunched.time).toBe("Anytime");
    const applied = applyFilters("events", relaunched, NOW);
    expect(applied.from).toBeNull();
    expect(applied.to).toBeNull();
  });

  it("drops a category that is no longer offered", () => {
    saveFilters("events", { ...changedEventsFilter(), categories: ["Retired", "Sport"] });

    expect(opened("events").categories).toEqual(["Sport"]);
    expect(categoryQuery(opened("events").categories)).toEqual(["sport"]);
  });

  it("reads a corrupt save as nothing", () => {
    localStorage.setItem(STORAGE_KEYS.feedFiltersEvents, "not json");

    expect(readStoredFilters("events")).toBeNull();
    expect(opened("events").sort).toBe("newest");
  });

  it("forgets only the feed it is asked about", () => {
    saveFilters("events", changedEventsFilter());
    saveFilters("clubs", defaultFilters());

    forgetFilters("events");

    expect(readStoredFilters("events")).toBeNull();
    expect(readStoredFilters("clubs")).not.toBeNull();
  });

  it("forgets every feed when the session ends", () => {
    saveFilters("events", changedEventsFilter());
    saveFilters("clubs", defaultFilters());

    // `SessionProvider` calls this, not a store method of its own (ticket 2.2).
    clearStored();

    expect(readStoredFilters("events")).toBeNull();
    expect(readStoredFilters("clubs")).toBeNull();
  });
});

// =====================================================================================
// The rest of the spec's rules, which iOS has no tests for
// =====================================================================================

describe("sort labels and hints", () => {
  it("names the three sorts as the pills do", () => {
    expect(sortLabel("trending")).toBe("Trending");
    expect(sortLabel("newest")).toBe("Newest");
    expect(sortLabel("location")).toBe("Location");
  });

  it("explains Trending everywhere and Newest only on events", () => {
    expect(sortHint("events", "trending")).toMatch(/^Popular, new and soon-starting/);
    expect(sortHint("clubs", "trending")).toMatch(/^Popular, new and soon-starting/);
    expect(sortHint("events", "newest")).toMatch(/^Newest events near this location/);
    expect(sortHint("clubs", "newest")).toBeNull();
    expect(sortHint("events", "location")).toBeNull();
  });
});

describe("time windows", () => {
  const range = (time: FeedFilters["time"]) => timeRange({ ...defaultFilters(), time }, NOW);

  it("Anytime asks for no window", () => {
    expect(range("Anytime")).toEqual({ from: null, to: null });
  });

  it("measures every window from now, as iOS does", () => {
    // iOS's Tomorrow also starts at now, so it takes in today (Filter.swift:19).
    expect(range("Today")).toEqual({ from: NOW, to: new Date(NOW.getTime() + days(1)) });
    expect(range("Tomorrow")).toEqual({ from: NOW, to: new Date(NOW.getTime() + days(2)) });
    expect(range("This Week")).toEqual({ from: NOW, to: new Date(NOW.getTime() + days(7)) });
    expect(range("This Month")).toEqual({ from: NOW, to: new Date(NOW.getTime() + days(30)) });
    expect(range("This Year")).toEqual({ from: NOW, to: new Date(NOW.getTime() + days(365)) });
  });

  it("Custom asks for exactly the two instants picked", () => {
    const from = new Date(NOW.getTime() + days(2));
    const to = new Date(NOW.getTime() + days(4));
    expect(
      timeRange(
        { ...defaultFilters(), time: "Custom", customFrom: from.toISOString(), customTo: to.toISOString() },
        NOW,
      ),
    ).toEqual({ from, to });
  });

  it("keeps a custom end at least fifteen minutes after its start", () => {
    const from = new Date(NOW.getTime() + days(1));
    expect(clampCustomEnd(from, from)).toEqual(new Date(from.getTime() + MIN_CUSTOM_RANGE_MS));
    expect(clampCustomEnd(from, new Date(from.getTime() + minutes(5)))).toEqual(
      new Date(from.getTime() + MIN_CUSTOM_RANGE_MS),
    );
    const later = new Date(from.getTime() + days(2));
    expect(clampCustomEnd(from, later)).toBe(later);
  });

  it("reads an unknown time name as Anytime, keeping the rest of the save", () => {
    const read = interpret(
      { ...toStored(changedEventsFilter()), time: "Next Decade" },
      "events",
      NOW,
    );
    expect(read.time).toBe("Anytime");
    expect(read.sort).toBe("trending");
    expect(read.distance).toBe(50);
  });
});

describe("distance", () => {
  it("reads out kilometres, and the sentinel as Any distance", () => {
    expect(distanceLabel(1)).toBe("1 km");
    expect(distanceLabel(300)).toBe("300 km");
    expect(distanceLabel(ANY_DISTANCE)).toBe("Any distance");
  });

  it("puts a hand-edited distance back between 1 km and the sentinel", () => {
    const read = (distance: number) => interpret({ ...toStored(defaultFilters()), distance }, "events", NOW).distance;
    expect(read(0)).toBe(1);
    expect(read(-40)).toBe(1);
    expect(read(5000)).toBe(300);
    expect(read(ANY_DISTANCE + 1)).toBe(ANY_DISTANCE);
    expect(read(50)).toBe(50);
  });
});

describe("the filter button's dot", () => {
  it("is off on the defaults and on for anything else", () => {
    expect(hasCustomFilter("events", defaultFilters())).toBe(false);
    expect(hasCustomFilter("clubs", defaultFilters())).toBe(false);

    expect(hasCustomFilter("events", { ...defaultFilters(), sort: "trending" })).toBe(true);
    expect(hasCustomFilter("events", { ...defaultFilters(), distance: 300 })).toBe(true);
    expect(hasCustomFilter("events", { ...defaultFilters(), time: "Today" })).toBe(true);
    expect(hasCustomFilter("events", { ...defaultFilters(), categories: ["Sport"] })).toBe(true);
  });

  it("ignores a date window on clubs, which cannot send one", () => {
    expect(hasCustomFilter("clubs", { ...defaultFilters(), time: "Today" })).toBe(false);
    expect(hasCustomFilter("clubs", { ...defaultFilters(), sort: "location" })).toBe(true);
  });
});

describe("the feed's query", () => {
  const centre = { latitude: 42.7, longitude: 23.3 };

  it("sends the defaults as the feed sent them before this ticket", () => {
    expect(filterSearch("events", applyFilters("events", defaultFilters(), NOW), centre)).toEqual({
      latitude: 42.7,
      longitude: 23.3,
      distance: ANY_DISTANCE,
      sortBy: "NEARBY_NEWEST",
      fromDate: undefined,
      toDate: undefined,
      categories: undefined,
    });
  });

  it("sends the window, the distance and the categories events asked for", () => {
    const search = filterSearch("events", applyFilters("events", changedEventsFilter(), NOW), centre);
    expect(search.sortBy).toBe("TRENDING");
    expect(search.distance).toBe(50);
    expect(search.fromDate).toBe(NOW.toISOString());
    expect(search.toDate).toBe(new Date(NOW.getTime() + days(1)).toISOString());
    expect(search.categories).toEqual(["social", "sport"]);
  });

  it("never sends a date for clubs, whatever time is set", () => {
    const search = filterSearch("clubs", applyFilters("clubs", changedEventsFilter(), NOW), centre);
    expect(search.sortBy).toBe("TRENDING");
    expect(search.fromDate).toBeUndefined();
    expect(search.toDate).toBeUndefined();
    expect(search.categories).toEqual(["social", "sport"]);
  });

  it("fixes the window once, so a later render cannot move it", () => {
    const applied = applyFilters("events", { ...defaultFilters(), time: "Today" }, NOW);
    const later = new Date(NOW.getTime() + minutes(30));
    expect(filterSearch("events", applied, centre).fromDate).toBe(NOW.toISOString());
    expect(applyFilters("events", { ...defaultFilters(), time: "Today" }, later).from).toBe(
      later.toISOString(),
    );
  });
});

describe("remember these filters", () => {
  it("writes the custom range only while Custom is picked", () => {
    const custom = {
      ...defaultFilters(),
      time: "Custom" as const,
      customFrom: NOW.toISOString(),
      customTo: new Date(NOW.getTime() + days(1)).toISOString(),
    };
    expect(toStored(custom).customFrom).toBe(NOW.toISOString());
    expect(toStored({ ...custom, time: "Today" }).customFrom).toBeNull();
  });

  it("saves on Submit and says so", () => {
    const change = applySaveChoice({
      kind: "events",
      remember: true,
      saved: null,
      filters: changedEventsFilter(),
    });

    expect(change).toBe("saved");
    expect(readStoredFilters("events")?.sort).toBe("trending");
  });

  it("says nothing when Submit saves what is already saved", () => {
    const filters = changedEventsFilter();
    saveFilters("events", filters);

    expect(
      applySaveChoice({ kind: "events", remember: true, saved: toStored(filters), filters }),
    ).toBeNull();
  });

  it("removes on Submit with the toggle off, and says so once", () => {
    const filters = changedEventsFilter();
    saveFilters("events", filters);

    expect(
      applySaveChoice({ kind: "events", remember: false, saved: toStored(filters), filters }),
    ).toBe("removed");
    expect(readStoredFilters("events")).toBeNull();
    expect(applySaveChoice({ kind: "events", remember: false, saved: null, filters })).toBeNull();
  });

  it("captions the card as iOS does, with Select and this browser", () => {
    const filters = changedEventsFilter();
    const current = toStored(filters);

    expect(rememberCaption({ remember: true, saved: current, current })).toBe(
      "Saved. The feed opens with these until you change them.",
    );
    expect(rememberCaption({ remember: true, saved: null, current })).toBe(
      "Saved when you select Submit, and kept until you change them.",
    );
    expect(rememberCaption({ remember: false, saved: null, current })).toBe(
      "Keeps these filters in this browser until you change them.",
    );
    expect(rememberCaption({ remember: false, saved: current, current })).toBe(
      "Your saved filters are removed when you select Submit.",
    );
  });

  it("counts a fallback the sheet applied as a change", () => {
    // A custom range that has ended opens the sheet on Anytime, so what is in store is no longer
    // what the sheet holds — iOS's `==` sees the same difference.
    const stored = {
      ...toStored(defaultFilters()),
      time: "Custom",
      customFrom: new Date(NOW.getTime() - days(2)).toISOString(),
      customTo: new Date(NOW.getTime() - days(1)).toISOString(),
    };
    const opened = interpret(stored, "events", NOW);

    expect(rememberCaption({ remember: true, saved: stored, current: toStored(opened) })).toBe(
      "Saved when you select Submit, and kept until you change them.",
    );
  });
});

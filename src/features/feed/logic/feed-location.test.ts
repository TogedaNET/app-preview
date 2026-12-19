// UnitTests/FeedLocationStoreTests.swift, case for case. Four of its seventeen were already ported
// by ticket 1.4, where the pieces they test live: `testNamesReadCityCommaCountry`,
// `testProfileCityMapsCityAndCountry`, `testProfileCityWithoutCityOrCountryUsesItsName` and the
// same-city rule behind `testPickingACityAgainMovesItToTheTop` are in
// `src/features/places/logic/place.test.ts`. The other thirteen are here, plus the web's own rules.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CityPlace } from "~/lib/app-api/types/places";
import { STORAGE_KEYS } from "~/lib/storage/local";
import {
  addRecent,
  cityButtonLabel,
  clearFeedLocation,
  distanceMetres,
  effectiveSelection,
  feedCentre,
  type FeedLocation,
  locationCentre,
  locationPlace,
  pickedPlace,
  type Point,
  readFeedLocation,
  readRecents,
  RECENTS_LIMIT,
  saveFeedLocation,
  saveRecents,
  shouldRename,
  withoutRecent,
} from "./feed-location";

const sofia: CityPlace = { city: "Sofia", country: "Bulgaria", latitude: 42.6977, longitude: 23.3219 };
const plovdiv: CityPlace = { city: "Plovdiv", country: "Bulgaria", latitude: 42.1354, longitude: 24.7453 };
const gps: Point = { latitude: 42.65, longitude: 23.38 };
const city = (name: string): CityPlace => ({ city: name, country: "Bulgaria", latitude: 42, longitude: 24 });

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

/**
 * `FeedLocationStore` itself: the pure rules over the browser's store, so each case below reads
 * like its Swift original. Making one is iOS's `init(defaults:)` — a relaunch.
 */
function store() {
  const saved = readFeedLocation();
  let selection: FeedLocation = saved ?? { kind: "current" };
  let recents = readRecents();
  let fix: Point | null = null;

  return {
    get selection() {
      return selection;
    },
    get recents() {
      return recents;
    },
    get pickedPlace() {
      return pickedPlace(selection);
    },
    get centre() {
      return locationCentre(selection, fix);
    },
    select(next: FeedLocation) {
      selection = next;
      saveFeedLocation(next);
      if (next.kind === "place") {
        recents = addRecent(recents, next.place);
        saveRecents(recents);
      }
    },
    removeRecent(place: CityPlace) {
      recents = withoutRecent(recents, place);
      saveRecents(recents);
    },
    clearRecents() {
      recents = [];
      saveRecents(recents);
    },
    updateGPS(point: Point) {
      fix = point;
    },
    clear: clearFeedLocation,
  };
}

const place = (p: CityPlace): FeedLocation => ({ kind: "place", place: p });
const current: FeedLocation = { kind: "current" };

beforeEach(() => {
  vi.stubGlobal("localStorage", fakeStorage());
});

describe("saving", () => {
  // testStartsOnCurrentLocationWithNoRecents, :40-45
  it("starts on Current location with no recents", () => {
    const s = store();
    expect(s.selection).toEqual(current);
    expect(s.recents).toEqual([]);
    expect(s.pickedPlace).toBeNull();
  });

  // testPickedCityIsRememberedAfterARelaunch, :47-55
  it("remembers a picked city after a relaunch", () => {
    store().select(place(sofia));

    const relaunched = store();
    expect(relaunched.selection).toEqual(place(sofia));
    expect(relaunched.pickedPlace).toEqual(sofia);
    expect(relaunched.recents).toEqual([sofia]);
  });

  // testCurrentLocationIsRememberedAsAMode, :57-65
  it("remembers Current location as a mode", () => {
    const s = store();
    s.select(place(sofia));
    s.select(current);

    const relaunched = store();
    expect(relaunched.selection).toEqual(current);
    expect(relaunched.recents).toEqual([sofia]);
  });

  // testCurrentLocationIsNotARecent, :67-71
  it("does not make Current location a recent", () => {
    const s = store();
    s.select(current);
    expect(s.recents).toEqual([]);
  });

  // testPickingACityAgainMovesItToTheTop, :73-82
  it("moves a city that is picked again to the top", () => {
    const s = store();
    s.select(place(sofia));
    s.select(place(plovdiv));

    const sofiaAgain: CityPlace = { city: "sofia", country: "Bulgaria", latitude: 42.698, longitude: 23.322 };
    s.select(place(sofiaAgain));

    expect(s.recents).toEqual([sofiaAgain, plovdiv]);
  });

  // testRecentsKeepTheLastFive, :84-92
  it("keeps the last five recents", () => {
    const s = store();
    for (const name of ["Sofia", "Plovdiv", "Varna", "Burgas", "Ruse", "Pleven"]) s.select(place(city(name)));

    expect(s.recents.map((r) => r.city)).toEqual(["Pleven", "Ruse", "Burgas", "Varna", "Plovdiv"]);
    expect(store().recents).toHaveLength(RECENTS_LIMIT);
  });

  // testRemovingARecentIsRemembered, :94-102
  it("remembers a removed recent", () => {
    const s = store();
    s.select(place(sofia));
    s.select(place(plovdiv));
    s.removeRecent(sofia);

    expect(s.recents).toEqual([plovdiv]);
    expect(store().recents).toEqual([plovdiv]);
  });

  // testClearingRecentsIsRememberedAndKeepsThePick, :104-112
  it("remembers cleared recents and keeps the pick", () => {
    const s = store();
    s.select(place(sofia));
    s.clearRecents();

    const relaunched = store();
    expect(relaunched.recents).toEqual([]);
    expect(relaunched.selection).toEqual(place(sofia));
  });

  // testCorruptSavedLocationFallsBackToCurrentLocation, :114-121
  it("falls back to Current location when what was saved cannot be read", () => {
    localStorage.setItem(STORAGE_KEYS.feedLocation, "not json");
    localStorage.setItem(STORAGE_KEYS.feedRecents, "not json");

    const s = store();
    expect(s.selection).toEqual(current);
    expect(s.recents).toEqual([]);
  });

  // The web's own: a value that parses but is not a feed location, or a recent that is not a city.
  it("falls back when what was saved is the wrong shape", () => {
    localStorage.setItem(STORAGE_KEYS.feedLocation, JSON.stringify({ kind: "place", place: { city: "Sofia" } }));
    localStorage.setItem(STORAGE_KEYS.feedRecents, JSON.stringify([{ city: "Sofia", country: "Bulgaria" }]));

    const s = store();
    expect(s.selection).toEqual(current);
    expect(s.recents).toEqual([]);
  });

  // The web's own: a longer list is cut back on read, not only on write.
  it("keeps only five recents out of a longer saved list", () => {
    saveRecents(["a", "b", "c", "d", "e", "f", "g"].map(city));
    localStorage.setItem(STORAGE_KEYS.feedRecents, JSON.stringify(["a", "b", "c", "d", "e", "f", "g"].map(city)));

    expect(store().recents.map((r) => r.city)).toEqual(["a", "b", "c", "d", "e"]);
  });

  // testClearForgetsThePickAndRecents, :123-131
  it("forgets the pick and the recents when it is cleared", () => {
    const s = store();
    s.select(place(sofia));
    s.clear();

    const relaunched = store();
    expect(relaunched.selection).toEqual(current);
    expect(relaunched.recents).toEqual([]);
  });
});

describe("centre and names", () => {
  // testPickedCityCentresOnTheCityNotTheUser, :135-139
  it("centres a picked city on the city, not the person", () => {
    expect(locationCentre(place(sofia), gps)).toEqual({ latitude: sofia.latitude, longitude: sofia.longitude });
  });

  // testCurrentLocationCentresOnTheUser, :141-146
  it("centres Current location on the person, and on nothing before the first fix", () => {
    expect(locationCentre(current, gps)).toEqual(gps);
    expect(locationCentre(current, null)).toBeNull();
  });

  // testStoreCentreFollowsTheSelectionAndTheLatestFix, :148-157
  it("follows the selection and the latest fix", () => {
    const s = store();
    expect(s.centre).toBeNull();

    s.updateGPS(gps);
    expect(s.centre).toEqual(gps);

    s.select(place(plovdiv));
    expect(s.centre).toEqual({ latitude: plovdiv.latitude, longitude: plovdiv.longitude });
  });

  // testPickedCityNamesItselfAndCurrentLocationNamesWhereTheUserIs, :179-183
  it("names the picked city, or where the person is", () => {
    expect(locationPlace(place(plovdiv), sofia)).toEqual(plovdiv);
    expect(locationPlace(current, sofia)).toEqual(sofia);
    expect(locationPlace(current, null)).toBeNull();
  });
});

// The web's own default (SPEC D2): iOS forces its city sheet instead of falling back to a city.
describe("effective selection", () => {
  it("prefers what was saved over the profile city", () => {
    expect(effectiveSelection(place(sofia), plovdiv)).toEqual(place(sofia));
    expect(effectiveSelection(current, plovdiv)).toEqual(current);
  });

  it("starts on the profile city when nothing has been picked", () => {
    expect(effectiveSelection(null, plovdiv)).toEqual(place(plovdiv));
  });

  it("has nothing to centre on without a profile city, or with the backend's empty one", () => {
    expect(effectiveSelection(null, null)).toEqual(current);
    expect(effectiveSelection(null, { city: "", country: "", latitude: 0, longitude: 0 })).toEqual(current);
  });
});

// iOS CustomNavBar.swift:155-157, plus the web's fallback and "nothing to centre on" cases.
describe("the city button's label", () => {
  const label = (over: Partial<Parameters<typeof cityButtonLabel>[0]>) =>
    cityButtonLabel({ selection: current, currentPlace: null, locating: false, fix: null, fallback: null, ...over });

  it("names a picked city", () => {
    expect(label({ selection: place(sofia) })).toEqual({ text: "Sofia", hasCity: true });
  });

  it("names the city the person is in", () => {
    expect(label({ currentPlace: plovdiv, fix: gps })).toEqual({ text: "Plovdiv", hasCity: true });
  });

  it("says Locating… while a fix is being taken or named", () => {
    expect(label({ locating: true })).toEqual({ text: "Locating…", hasCity: false });
  });

  it("says Near you when the fix cannot be named", () => {
    expect(label({ fix: gps })).toEqual({ text: "Near you", hasCity: false });
  });

  it("names the profile city when Current location has no fix to offer", () => {
    expect(label({ fallback: sofia })).toEqual({ text: "Sofia", hasCity: true });
  });

  it("says Choose a city when there is nothing to centre on", () => {
    expect(label({})).toEqual({ text: "Choose a city", hasCity: false });
    expect(label({ fallback: { city: "", country: "", latitude: 0, longitude: 0 } })).toEqual({
      text: "Choose a city",
      hasCity: false,
    });
  });
});

// D10: the profile city stands in whenever the chosen mode cannot give a point.
describe("the feed's centre", () => {
  it("takes the picked city, then the fix, then the profile city", () => {
    expect(feedCentre(place(plovdiv), gps, sofia)).toEqual({ latitude: plovdiv.latitude, longitude: plovdiv.longitude });
    expect(feedCentre(current, gps, sofia)).toEqual(gps);
    expect(feedCentre(current, null, sofia)).toEqual({ latitude: sofia.latitude, longitude: sofia.longitude });
  });

  it("is nothing when there is no city anywhere", () => {
    expect(feedCentre(current, null, null)).toBeNull();
    expect(feedCentre(current, null, { city: "", country: "", latitude: 0, longitude: 0 })).toBeNull();
  });
});

// `updateGPS`, FeedLocationStore.swift:153-166.
describe("the 1 km re-name rule", () => {
  const named = { latitude: 42.6977, longitude: 23.3219 };

  it("does not look the city up again for a fix close to the one already named", () => {
    const nearby = { latitude: 42.7, longitude: 23.325 };
    expect(distanceMetres(named, nearby)).toBeLessThan(1000);
    expect(shouldRename(nearby, { named, naming: null })).toBe(false);
  });

  it("looks it up again once the person has moved a kilometre", () => {
    const away = { latitude: 42.71, longitude: 23.34 };
    expect(distanceMetres(named, away)).toBeGreaterThan(1000);
    expect(shouldRename(away, { named, naming: null })).toBe(true);
  });

  it("does not restart a lookup already running for the same spot", () => {
    expect(shouldRename({ latitude: 42.698, longitude: 23.322 }, { named: null, naming: named })).toBe(false);
  });

  it("looks a city up when none is known and none is being looked up", () => {
    expect(shouldRename(gps, { named: null, naming: null })).toBe(true);
  });

  it("measures real distances", () => {
    // Sofia to Plovdiv is about 130 km.
    expect(distanceMetres(sofia, plovdiv)).toBeGreaterThan(125_000);
    expect(distanceMetres(sofia, plovdiv)).toBeLessThan(135_000);
    expect(distanceMetres(sofia, sofia)).toBe(0);
  });
});

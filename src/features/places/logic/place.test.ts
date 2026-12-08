// Ported from UnitTests/FeedLocationStoreTests.swift (the FeedPlace cases), plus the bias
// rectangle, which iOS gets from MKCoordinateRegion.
import { describe, expect, it } from "vitest";
import type { BaseLocation } from "~/lib/api/types";
import { biasRectangle, cityPlaceFromLocation, isSameCity, placeTitle, toBaseLocation } from "./place";

const sofia = { city: "Sofia", country: "Bulgaria", latitude: 42.6977, longitude: 23.3219 };
const plovdiv = { city: "Plovdiv", country: "Bulgaria", latitude: 42.1354, longitude: 24.7453 };

describe("placeTitle", () => {
  // testNamesReadCityCommaCountry, FeedLocationStoreTests.swift:159-162
  it("reads 'City, Country', and just the city when the country is unknown", () => {
    expect(placeTitle(sofia)).toBe("Sofia, Bulgaria");
    expect(placeTitle({ city: "Sofia", country: "" })).toBe("Sofia");
  });
});

describe("isSameCity", () => {
  // testPickingACityAgainMovesItToTheTop, :73-82: a differently cased pick at another point is
  // the same city, so it replaces the recent instead of adding one.
  it("ignores case and the exact point", () => {
    expect(isSameCity({ ...sofia, city: "sofia", latitude: 42.698, longitude: 23.322 }, sofia)).toBe(true);
    expect(isSameCity({ ...sofia, country: "bulgaria" }, sofia)).toBe(true);
  });

  it("tells two cities and two countries apart", () => {
    expect(isSameCity(plovdiv, sofia)).toBe(false);
    expect(isSameCity({ ...sofia, country: "Serbia" }, sofia)).toBe(false);
  });
});

describe("cityPlaceFromLocation", () => {
  // testProfileCityMapsCityAndCountry, :166-170
  it("takes the city and country the backend sent", () => {
    const location: BaseLocation = {
      name: "Sofia, Bulgaria",
      city: "Sofia",
      country: "Bulgaria",
      latitude: 42.6977,
      longitude: 23.3219,
    };
    expect(cityPlaceFromLocation(location)).toEqual(sofia);
  });

  // testProfileCityWithoutCityOrCountryUsesItsName, :172-177
  it("falls back to the location's name, with no country", () => {
    const place = cityPlaceFromLocation({ name: "Sofia", latitude: 42.6977, longitude: 23.3219 });
    expect(place).toEqual({ city: "Sofia", country: "", latitude: 42.6977, longitude: 23.3219 });
    expect(placeTitle(place)).toBe("Sofia");
  });
});

describe("toBaseLocation", () => {
  it("leaves out the address of a city, as iOS does", () => {
    const location = toBaseLocation({
      name: "Sofia, Bulgaria",
      city: "Sofia",
      state: "Sofia-grad",
      country: "Bulgaria",
      latitude: 42.6977,
      longitude: 23.3219,
    });
    expect(location).toEqual({
      name: "Sofia, Bulgaria",
      city: "Sofia",
      state: "Sofia-grad",
      country: "Bulgaria",
      latitude: 42.6977,
      longitude: 23.3219,
    });
    expect("address" in location).toBe(false);
  });

  it("keeps a venue's street address", () => {
    expect(
      toBaseLocation({
        name: "Raiffeisen Bank",
        address: "18 Gogol Street",
        city: "Sofia",
        state: "Sofia-grad",
        country: "Bulgaria",
        latitude: 42.69,
        longitude: 23.32,
      }).address,
    ).toBe("18 Gogol Street");
  });
});

describe("biasRectangle", () => {
  it("spans 500 km each way, as iOS's 1,000 km region does", () => {
    const bias = biasRectangle(sofia);
    expect(bias.high.latitude - sofia.latitude).toBeCloseTo(4.4916, 3);
    expect(sofia.latitude - bias.low.latitude).toBeCloseTo(4.4916, 3);
    // A degree of longitude is shorter at 42.7°, so 500 km covers more of them.
    expect(bias.high.longitude - sofia.longitude).toBeCloseTo(6.1114, 3);
    expect(sofia.longitude - bias.low.longitude).toBeCloseTo(6.1114, 3);
  });

  it("stops at the pole and takes every longitude there", () => {
    const bias = biasRectangle({ latitude: 89, longitude: 10 });
    expect(bias.high.latitude).toBe(90);
    expect(bias.low.longitude).toBe(-180);
    expect(bias.high.longitude).toBe(180);
  });

  it("wraps across the date line", () => {
    const bias = biasRectangle({ latitude: 0, longitude: 178 });
    expect(bias.high.longitude).toBeCloseTo(-177.5084, 3);
    expect(bias.low.longitude).toBeCloseTo(173.5084, 3);
  });
});

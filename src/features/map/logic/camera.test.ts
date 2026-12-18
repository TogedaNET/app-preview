// Where the camera starts and where a picked place puts it (iOS `setLocation`, no tests on iOS).
import { describe, expect, it } from "vitest";
import { CITY_SPAN, metersToSpan, placeView, regionFromBounds, startingView } from "./camera";

const sofia = { latitude: 42.6977, longitude: 23.3219 };
const london = { latitude: 51.5072, longitude: -0.1276 };

describe("startingView", () => {
  it("prefers the feed city, which ticket 2.2 fills in", () => {
    expect(startingView(sofia, london)).toEqual({
      latitude: 42.6977,
      longitude: 23.3219,
      latitudeSpan: CITY_SPAN,
      longitudeSpan: CITY_SPAN,
    });
  });

  it("falls back to the profile city", () => {
    expect(startingView(null, london).latitude).toBe(51.5072);
  });

  it("reads 0, 0 as no city at all", () => {
    // The backend's empty location, not a point in the Gulf of Guinea.
    expect(startingView({ latitude: 0, longitude: 0 }, london).latitude).toBe(51.5072);
    expect(startingView(null, { latitude: 0, longitude: 0 }).longitudeSpan).toBe(360);
  });

  it("shows the world when there is nothing to centre on", () => {
    expect(startingView(null, null)).toEqual({ latitude: 20, longitude: 0, latitudeSpan: 120, longitudeSpan: 360 });
  });
});

describe("metersToSpan", () => {
  it("turns 5 km into degrees", () => {
    const { latitudeSpan, longitudeSpan } = metersToSpan(5000, 0);
    expect(latitudeSpan).toBeCloseTo(0.0449, 4);
    expect(longitudeSpan).toBeCloseTo(0.0449, 4);
  });

  it("widens the longitude span as the meridians converge", () => {
    expect(metersToSpan(5000, 60).longitudeSpan).toBeCloseTo(0.0449 * 2, 3);
    expect(metersToSpan(5000, 42.6977).longitudeSpan).toBeGreaterThan(metersToSpan(5000, 0).longitudeSpan);
  });

  it("gives up gracefully at the pole, where longitude has no width", () => {
    expect(metersToSpan(5000, 90).longitudeSpan).toBe(360);
  });
});

describe("placeView", () => {
  it("is a 5 km box around the picked place", () => {
    const view = placeView(sofia);
    expect(view.latitude).toBe(sofia.latitude);
    expect(view.latitudeSpan).toBeCloseTo(0.0449, 4);
  });
});

describe("regionFromBounds", () => {
  it("turns Google's corners into a centre and a span", () => {
    expect(regionFromBounds({ north: 1, south: -1, east: 2, west: -2 })).toEqual({
      latitude: 0,
      longitude: 0,
      latitudeSpan: 2,
      longitudeSpan: 4,
    });
  });

  it("reads a viewport across the antimeridian", () => {
    // Google reports west > east there; the span wraps and the centre stays in (-180, 180].
    expect(regionFromBounds({ north: 1, south: -1, east: -179, west: 179 })).toEqual({
      latitude: 0,
      longitude: 180,
      latitudeSpan: 2,
      longitudeSpan: 2,
    });
    expect(regionFromBounds({ north: 1, south: -1, east: -170, west: 178 })).toEqual({
      latitude: 0,
      longitude: -176,
      latitudeSpan: 2,
      longitudeSpan: 12,
    });
  });
});

// Which events a preview surface shows and in what order (iOS `openCarousel`, which has no tests).
import { describe, expect, it } from "vitest";
import type { MapRegion } from "~/lib/app-api/map";
import type { MapEvent } from "~/lib/app-api/types/map";
import { carouselOrder, isInVisibleRegion, listOrder } from "./previews";

const event = (id: string, latitude: number, longitude: number): MapEvent => ({
  id,
  title: id,
  status: "NOT_STARTED",
  participantsCount: 1,
  payment: 0,
  image: null,
  currencySymbol: "€",
  latitude,
  longitude,
  address: null,
  place: "",
});

const region: MapRegion = { latitude: 0, longitude: 0, latitudeSpan: 2, longitudeSpan: 2 };

describe("isInVisibleRegion", () => {
  it("includes the centre and the boundary", () => {
    expect(isInVisibleRegion({ latitude: 0, longitude: 0 }, region)).toBe(true);
    expect(isInVisibleRegion({ latitude: 1, longitude: 1 }, region)).toBe(true);
    expect(isInVisibleRegion({ latitude: -1, longitude: -1 }, region)).toBe(true);
  });

  it("excludes a point outside either axis", () => {
    expect(isInVisibleRegion({ latitude: 1.01, longitude: 0 }, region)).toBe(false);
    expect(isInVisibleRegion({ latitude: 0, longitude: -1.01 }, region)).toBe(false);
  });

  it("measures longitude the short way round the antimeridian", () => {
    const edge: MapRegion = { latitude: 0, longitude: 179.5, latitudeSpan: 2, longitudeSpan: 2 };
    // Half a degree east of the camera's centre, and on the other side of the date line.
    expect(isInVisibleRegion({ latitude: 0, longitude: -180 }, edge)).toBe(true);
    expect(isInVisibleRegion({ latitude: 0, longitude: -179 }, edge)).toBe(false);
  });
});

describe("carouselOrder", () => {
  const anchor = event("anchor", 0, 0);

  it("puts the tapped event first, then the rest by distance", () => {
    const events = [event("far", 0, 0.8), anchor, event("near", 0, 0.1), event("middle", 0, 0.4)];
    expect(carouselOrder(anchor, events, region).map((e) => e.id)).toEqual(["anchor", "near", "middle", "far"]);
  });

  it("breaks equal distances by ascending id", () => {
    const events = [anchor, event("b", 0, 0.5), event("a", 0, -0.5), event("c", 0.5, 0)];
    // All three sit 0.5 degrees out; only the id separates them.
    expect(carouselOrder(anchor, events, region).map((e) => e.id)).toEqual(["anchor", "a", "b", "c"]);
  });

  it("leaves out what is off screen", () => {
    const events = [anchor, event("offscreen", 40, 40), event("near", 0, 0.1)];
    expect(carouselOrder(anchor, events, region).map((e) => e.id)).toEqual(["anchor", "near"]);
  });
});

describe("listOrder", () => {
  it("sorts by distance from the middle of the map, ties by id", () => {
    const events = [event("far", 0, 0.9), event("b", 0, 0.2), event("a", 0, -0.2), event("offscreen", 0, 80)];
    expect(listOrder(events, region).map((e) => e.id)).toEqual(["a", "b", "far"]);
  });
});

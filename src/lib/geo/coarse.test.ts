import { describe, expect, it } from "vitest";
import { mapPoint } from "./coarse";

const SOFIA = { latitude: 42.697708, longitude: 23.321867 };

describe("mapPoint", () => {
  it("keeps the exact point for someone who may see it", () => {
    expect(mapPoint(SOFIA, true)).toEqual({ lat: 42.697708, lon: 23.321867, exact: true });
  });

  it("rounds to a neighbourhood for everyone else", () => {
    expect(mapPoint(SOFIA, false)).toEqual({ lat: 42.7, lon: 23.32, exact: false });
  });

  it("rounds a negative or tiny coordinate the same way", () => {
    expect(mapPoint({ latitude: -33.868819, longitude: 151.209295 }, false)).toEqual({
      lat: -33.87,
      lon: 151.21,
      exact: false,
    });
    expect(mapPoint({ latitude: 0, longitude: 0 }, false)).toEqual({ lat: 0, lon: 0, exact: false });
  });

  it("never leaves more than two decimals", () => {
    const { lat, lon } = mapPoint({ latitude: 1.23456789, longitude: -9.87654321 }, false);
    expect(lat).toBe(1.23);
    expect(lon).toBe(-9.88);
  });
});

import { describe, expect, it } from "vitest";
import { arrivalMessage, distanceText, haversineMeters } from "./arrival";

describe("distanceText", () => {
  it("shows metres under a kilometre, else one decimal", () => {
    expect(distanceText(999)).toBe("999 m");
    expect(distanceText(1000)).toBe("1.0 km");
    expect(distanceText(1249)).toBe("1.2 km");
  });
});

describe("arrivalMessage", () => {
  it("is null once confirmed", () => {
    expect(arrivalMessage({ kind: "confirmed" })).toBeNull();
  });
  it("names the distance when too far", () => {
    expect(arrivalMessage({ kind: "tooFar", meters: 120 })).toBe(
      "You're 120 m away. Get within 50 m of the location to check in.",
    );
  });
  it("has the iOS messages for every failure", () => {
    expect(arrivalMessage({ kind: "noLocation" })).toBe("Couldn't get your location. Allow location access, then try again.");
    expect(arrivalMessage({ kind: "failed" })).toBe("Couldn't confirm your arrival. Please try again.");
    expect(arrivalMessage({ kind: "noPermission" })).toContain("Location is off");
  });
});

describe("haversineMeters", () => {
  it("is 0 for the same point and ~111 km per degree of latitude", () => {
    expect(haversineMeters(42.7, 23.3, 42.7, 23.3)).toBe(0);
    expect(Math.round(haversineMeters(0, 0, 1, 0) / 1000)).toBe(111);
  });
});

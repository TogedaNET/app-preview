import { describe, expect, it } from "vitest";
import { joinNames, locationCityAndCountry, truncatedText } from "./text";

describe("locationCityAndCountry (iOS)", () => {
  const base = { name: "Venue", city: undefined, state: undefined, country: undefined };
  it("joins city, state and country, skipping a state equal to the city", () => {
    expect(locationCityAndCountry({ ...base, city: "Sofia", state: "Sofia", country: "Bulgaria" })).toBe("Sofia, Bulgaria");
    expect(locationCityAndCountry({ ...base, city: "Plovdiv", state: "Plovdiv Province", country: "Bulgaria" })).toBe(
      "Plovdiv, Plovdiv Province, Bulgaria",
    );
    expect(locationCityAndCountry({ ...base, state: "Texas", country: "USA" })).toBe("Texas, USA");
  });
  it("falls back to the name", () => {
    expect(locationCityAndCountry(base)).toBe("Venue");
  });
});

describe("truncatedText", () => {
  it("cuts after maxLength and adds ...", () => {
    expect(truncatedText("Sofia, Bulgaria", 28)).toBe("Sofia, Bulgaria");
    expect(truncatedText("abcdef", 3)).toBe("abc...");
  });
});

describe("joinNames", () => {
  it("joins names like ListFormatter", () => {
    expect(joinNames(["VIP"])).toBe("VIP");
    expect(joinNames(["VIP", "Standard"])).toBe("VIP and Standard");
    expect(joinNames(["A", "B", "C"])).toBe("A, B and C");
  });
});

import { describe, expect, it } from "vitest";
import { joinNames, locationCityAndCountry, trimAndLimitWhitespace, truncatedText } from "./text";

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

describe("trimAndLimitWhitespace", () => {
  it("trims whitespace and newlines from both ends", () => {
    expect(trimAndLimitWhitespace("  ada  ")).toBe("ada");
    expect(trimAndLimitWhitespace("\n\tada\n")).toBe("ada");
  });

  it("reads whitespace-only text as empty", () => {
    expect(trimAndLimitWhitespace("   ")).toBe("");
    expect(trimAndLimitWhitespace("\n\n")).toBe("");
    expect(trimAndLimitWhitespace("")).toBe("");
  });

  it("collapses four or more newlines to three and leaves fewer alone", () => {
    expect(trimAndLimitWhitespace("a\n\n\n\n\n\nb")).toBe("a\n\n\nb");
    expect(trimAndLimitWhitespace("a\n\n\nb")).toBe("a\n\n\nb");
    expect(trimAndLimitWhitespace("a\nb")).toBe("a\nb");
  });

  it("leaves inner spacing alone", () => {
    expect(trimAndLimitWhitespace(" book   club ")).toBe("book   club");
  });
});

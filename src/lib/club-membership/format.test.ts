import { describe, expect, it } from "vitest";
import {
  euro,
  formatBigNumbers,
  formatDeadline,
  formatLongDate,
  formatShortDate,
  formatTierPrice,
  locationCityAndCountry,
  parseCalendarDate,
  tierAccent,
  tierPriceLabel,
  truncatedText,
} from "./format";

describe("tierPriceLabel (ClubTierRowView.priceLabel)", () => {
  it("is Free at 0 and €x/mo otherwise, decimals only when needed", () => {
    expect(tierPriceLabel(0)).toBe("Free");
    expect(tierPriceLabel(10)).toBe("€10/mo");
    expect(tierPriceLabel(9.5)).toBe("€9.50/mo");
  });
});

describe("euro (TierCheckoutView.euro)", () => {
  it("drops decimals for whole amounts", () => {
    expect(euro(20)).toBe("€20");
    expect(euro(20.5)).toBe("€20.50");
    expect(euro(0)).toBe("€0");
  });
});

describe("formatTierPrice", () => {
  it("uses the currency code, no decimals when whole", () => {
    expect(formatTierPrice(5, "EUR")).toBe("€5");
    expect(formatTierPrice(7.5, "EUR")).toBe("€7.50");
    expect(formatTierPrice(10, "USD")).toBe("US$10");
  });
  it("falls back to the number for an unknown code", () => {
    expect(formatTierPrice(5, "??")).toBe("5");
  });
});

describe("dates", () => {
  it("formats d MMM yyyy and d MMM with Sep, never Sept", () => {
    const date = new Date(2026, 8, 3, 15, 0);
    expect(formatLongDate(date)).toBe("3 Sep 2026");
    expect(formatShortDate(date)).toBe("3 Sep");
  });
  it("reads a calendar date as that local day, whatever the time zone", () => {
    const date = parseCalendarDate("2026-12-15");
    expect(date && formatLongDate(date)).toBe("15 Dec 2026");
    expect(parseCalendarDate("2026-02-31")).toBeNull();
    expect(parseCalendarDate("15.12.2026")).toBeNull();
  });
  it("shows the raw deadline when it can't be read (iOS)", () => {
    expect(formatDeadline("2026-12-15")).toBe("15 Dec 2026");
    expect(formatDeadline("soon")).toBe("soon");
  });
});

describe("formatBigNumbers (iOS StringHelpers)", () => {
  it("abbreviates with one decimal from a thousand", () => {
    expect(formatBigNumbers(999)).toBe("999");
    expect(formatBigNumbers(1000)).toBe("1.0K");
    expect(formatBigNumbers(1500)).toBe("1.5K");
    expect(formatBigNumbers(2_000_000)).toBe("2.0M");
    expect(formatBigNumbers(3_100_000_000)).toBe("3.1B");
  });
});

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

describe("tierAccent", () => {
  it("accepts only the palette, case-insensitively", () => {
    expect(tierAccent("#D4AF37")).toBe("#D4AF37");
    expect(tierAccent("#d4af37")).toBe("#D4AF37");
    expect(tierAccent("#123456")).toBeNull();
    expect(tierAccent("red; background:url(x)")).toBeNull();
    expect(tierAccent(undefined)).toBeNull();
  });
});

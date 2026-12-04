import { describe, expect, it } from "vitest";
import { formatTierPrice, tierAccent, tierPriceLabel } from "./tier-format";

describe("tierPriceLabel (ClubTierRowView.priceLabel)", () => {
  it("is Free at 0 and €x/mo otherwise, decimals only when needed", () => {
    expect(tierPriceLabel(0)).toBe("Free");
    expect(tierPriceLabel(10)).toBe("€10/mo");
    expect(tierPriceLabel(9.5)).toBe("€9.50/mo");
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

describe("tierAccent", () => {
  it("accepts only the palette, case-insensitively", () => {
    expect(tierAccent("#D4AF37")).toBe("#D4AF37");
    expect(tierAccent("#d4af37")).toBe("#D4AF37");
    expect(tierAccent("#123456")).toBeNull();
    expect(tierAccent("red; background:url(x)")).toBeNull();
    expect(tierAccent(undefined)).toBeNull();
  });
});

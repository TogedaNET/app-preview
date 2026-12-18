import { describe, expect, it } from "vitest";
import { checkoutAmount, currencySymbol, euro, formatMoney, formatPriceRange } from "./money";

describe("formatMoney", () => {
  it("drops the decimals for whole amounts", () => {
    expect(formatMoney(20, "€")).toBe("€20");
    expect(formatMoney(0, "€")).toBe("€0");
  });
  it("keeps two decimals otherwise", () => {
    expect(formatMoney(20.5, "€")).toBe("€20.50");
    expect(formatMoney(4.99, "£")).toBe("£4.99");
  });
});

describe("checkoutAmount", () => {
  it("always shows two decimals after a space", () => {
    expect(checkoutAmount(12.5, "€")).toBe("€ 12.50");
    expect(checkoutAmount(0.1, "€")).toBe("€ 0.10");
    expect(checkoutAmount(95, "€")).toBe("€ 95.00");
  });
});

describe("currencySymbol", () => {
  it("falls back to €", () => {
    expect(currencySymbol(undefined)).toBe("€");
    expect(currencySymbol(null)).toBe("€");
    expect(currencySymbol({ symbol: "лв" })).toBe("лв");
  });
});

describe("euro (TierCheckoutView.euro)", () => {
  it("drops decimals for whole amounts", () => {
    expect(euro(20)).toBe("€20");
    expect(euro(20.5)).toBe("€20.50");
    expect(euro(0)).toBe("€0");
  });
});

describe("formatPriceRange", () => {
  it("shows Free for a missing, zero or negative price", () => {
    expect(formatPriceRange(undefined, undefined, "€")).toBe("Free");
    expect(formatPriceRange(0, 0, "€")).toBe("Free");
    expect(formatPriceRange(-5, null, "€")).toBe("Free");
  });

  it("still shows a range when the cheapest ticket is free", () => {
    expect(formatPriceRange(null, 20, "€")).toBe("€0 – €20");
    expect(formatPriceRange(0, 20, "€")).toBe("€0 – €20");
  });

  it("shows one price when there is no higher ticket", () => {
    expect(formatPriceRange(10, null, "€")).toBe("€10");
    expect(formatPriceRange(10, 10, "€")).toBe("€10");
    expect(formatPriceRange(10, 8, "€")).toBe("€10");
  });

  it("keeps two decimals only for fractional amounts", () => {
    expect(formatPriceRange(10.5, null, "€")).toBe("€10.50");
    expect(formatPriceRange(9.99, 20, "€")).toBe("€9.99 – €20");
  });

  it("shows a range for ticketed events, or 'from' when compact", () => {
    expect(formatPriceRange(10, 25, "£")).toBe("£10 – £25");
    expect(formatPriceRange(10, 25, "£", true)).toBe("from £10");
  });
});

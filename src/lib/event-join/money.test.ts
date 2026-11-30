import { describe, expect, it } from "vitest";
import { checkoutAmount, currencySymbol, formatMoney } from "./money";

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

import { describe, expect, it } from "vitest";
import { formatPriceRange, isTicketed } from "~/lib/pricing";

describe("isTicketed", () => {
  it("is true only when the backend sends toPayment", () => {
    expect(isTicketed({ toPayment: 25 })).toBe(true);
    expect(isTicketed({ toPayment: 0 })).toBe(true);
    expect(isTicketed({ toPayment: null })).toBe(false);
    expect(isTicketed({})).toBe(false);
  });
});

describe("formatPriceRange", () => {
  it("shows Free for a missing, zero or negative price", () => {
    expect(formatPriceRange(undefined, undefined, "€")).toBe("Free");
    expect(formatPriceRange(null, 20, "€")).toBe("Free");
    expect(formatPriceRange(0, 20, "€")).toBe("Free");
    expect(formatPriceRange(-5, null, "€")).toBe("Free");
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

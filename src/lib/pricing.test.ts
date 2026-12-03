import { describe, expect, it } from "vitest";
import { isTicketed } from "~/lib/pricing";

describe("isTicketed", () => {
  it("is true only when the backend sends toPayment", () => {
    expect(isTicketed({ toPayment: 25 })).toBe(true);
    expect(isTicketed({ toPayment: 0 })).toBe(true);
    expect(isTicketed({ toPayment: null })).toBe(false);
    expect(isTicketed({})).toBe(false);
  });
});

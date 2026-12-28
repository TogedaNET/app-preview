import { describe, expect, it } from "vitest";
import { given } from "./given";

describe("given", () => {
  it("rejects the explicit null the backend sends for an absent optional field", () => {
    expect(given(null)).toBe(false);
  });

  it("rejects a field that is simply missing", () => {
    expect(given(undefined)).toBe(false);
  });

  it("accepts the values a shaper must keep, zero and empty string included", () => {
    expect(given(0)).toBe(true);
    expect(given("")).toBe(true);
    expect(given(false)).toBe(true);
    expect(given("2027-08-01T18:00:00Z")).toBe(true);
  });
});

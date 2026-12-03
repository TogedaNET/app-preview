import { describe, expect, it } from "vitest";
import { holdExpired } from "./hold";

describe("holdExpired", () => {
  const start = 1_000_000;
  it("expires at exactly 5 minutes", () => {
    expect(holdExpired(start, start + 5 * 60_000 - 1)).toBe(false);
    expect(holdExpired(start, start + 5 * 60_000)).toBe(true);
  });
});

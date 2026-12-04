import { describe, expect, it } from "vitest";
import { formatBigNumbers } from "./numbers";

describe("formatBigNumbers (iOS StringHelpers)", () => {
  it("abbreviates with one decimal from a thousand", () => {
    expect(formatBigNumbers(999)).toBe("999");
    expect(formatBigNumbers(1000)).toBe("1.0K");
    expect(formatBigNumbers(1500)).toBe("1.5K");
    expect(formatBigNumbers(2_000_000)).toBe("2.0M");
    expect(formatBigNumbers(3_100_000_000)).toBe("3.1B");
  });
});

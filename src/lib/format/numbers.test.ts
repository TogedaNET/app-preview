import { describe, expect, it } from "vitest";
import { formatBigNumbers, heightLabel } from "./numbers";

describe("formatBigNumbers (iOS StringHelpers)", () => {
  it("abbreviates with one decimal from a thousand", () => {
    expect(formatBigNumbers(999)).toBe("999");
    expect(formatBigNumbers(1000)).toBe("1.0K");
    expect(formatBigNumbers(1500)).toBe("1.5K");
    expect(formatBigNumbers(2_000_000)).toBe("2.0M");
    expect(formatBigNumbers(3_100_000_000)).toBe("3.1B");
  });
});

describe("heightLabel (iOS convertCmToFeetAndInches)", () => {
  it("writes both units, truncating the inches", () => {
    expect(heightLabel(180)).toBe(`180 cm (5' 10")`);
    expect(heightLabel(152)).toBe(`152 cm (4' 11")`);
    expect(heightLabel(60)).toBe(`60 cm (1' 11")`);
    expect(heightLabel(280)).toBe(`280 cm (9' 2")`);
  });
});

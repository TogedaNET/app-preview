import { describe, expect, it } from "vitest";
import { EDUCATION_LEVELS, PERSONALITY_TYPES, RELATIONSHIP_STATUSES, WORKOUT_FREQUENCIES } from "./about-me";

// The counts are iOS's. A list that silently loses an entry would leave someone unable to pick
// the value their app profile already holds, so the lengths are asserted rather than assumed.
describe("the About Me catalogues match iOS GeneralData.swift", () => {
  it("has iOS's five education levels", () => {
    expect(EDUCATION_LEVELS).toHaveLength(5);
    expect(EDUCATION_LEVELS[0]).toBe("Bachelor degree");
    expect(EDUCATION_LEVELS.at(-1)).toBe("High school");
  });

  it("has iOS's five workout frequencies", () => {
    expect(WORKOUT_FREQUENCIES).toHaveLength(5);
    expect(WORKOUT_FREQUENCIES[0]).toBe("Everyday");
  });

  it("has iOS's three relationship statuses", () => {
    expect(RELATIONSHIP_STATUSES).toEqual(["Single", "In a relationship", "Married"]);
  });

  it("has all sixteen personality types, each four letters and unique", () => {
    expect(PERSONALITY_TYPES).toHaveLength(16);
    expect(new Set(PERSONALITY_TYPES).size).toBe(16);
    for (const type of PERSONALITY_TYPES) expect(type).toMatch(/^[EI][NS][FT][JP]$/);
  });
});

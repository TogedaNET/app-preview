import { describe, expect, it } from "vitest";
import { STEP_ICONS, STEP_TITLES, STEPS, stepAt, stepFromSearch, stepNumber, TOTAL_STEPS } from "./steps";

describe("the step list", () => {
  it("is iOS's eight, in order", () => {
    expect(STEPS).toEqual([
      "name",
      "birthday",
      "gender",
      "city",
      "occupation",
      "photos",
      "interests",
      "referral",
    ]);
    expect(TOTAL_STEPS).toBe(8);
  });

  it("has a title and an icon for every step", () => {
    for (const step of STEPS) {
      expect(STEP_TITLES[step].length).toBeGreaterThan(0);
      expect(STEP_ICONS[step].length).toBeGreaterThan(0);
    }
  });

  it("numbers from 1", () => {
    expect(stepNumber("name")).toBe(1);
    expect(stepNumber("referral")).toBe(8);
    expect(stepAt(1)).toBe("name");
    expect(stepAt(8)).toBe("referral");
    expect(stepAt(0)).toBe(null);
    expect(stepAt(9)).toBe(null);
  });
});

describe("stepFromSearch", () => {
  it("reads a step the flow has", () => {
    expect(stepFromSearch("?step=1")).toBe("name");
    expect(stepFromSearch("?step=7&returnTo=%2Fevent%2F1")).toBe("interests");
  });

  it("is null for anything else", () => {
    expect(stepFromSearch("")).toBe(null);
    expect(stepFromSearch("?step=0")).toBe(null);
    expect(stepFromSearch("?step=9")).toBe(null);
    expect(stepFromSearch("?step=abc")).toBe(null);
    expect(stepFromSearch("?step=")).toBe(null);
    expect(stepFromSearch("?step=001")).toBe(null);
  });
});

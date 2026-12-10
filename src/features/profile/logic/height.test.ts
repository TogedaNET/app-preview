import { describe, expect, it } from "vitest";
import { acceptHeightInput, heightIssue, parseHeight, MAX_HEIGHT_CM, MAX_HEIGHT_INPUT_CM, MIN_HEIGHT_CM } from "./height";

describe("heightIssue", () => {
  it("accepts a height inside iOS's range", () => {
    for (const cm of [MIN_HEIGHT_CM, 100, 170, 280, MAX_HEIGHT_CM]) {
      expect(heightIssue(cm)).toBeNull();
    }
  });

  it("refuses one outside it", () => {
    expect(heightIssue(59)).toBe("outOfRange");
    expect(heightIssue(281)).toBe("outOfRange");
    expect(heightIssue(1000)).toBe("outOfRange");
  });

  // iOS returns true for anything that doesn't parse, because height is optional
  // (EditProfileView.swift:917). An empty field must not block Save.
  it("treats an absent height as fine", () => {
    expect(heightIssue(null)).toBeNull();
  });
});

describe("acceptHeightInput", () => {
  it("keeps a value up to the input ceiling", () => {
    expect(acceptHeightInput("280", "28")).toBe("280");
    expect(acceptHeightInput(String(MAX_HEIGHT_INPUT_CM), "30")).toBe("300");
  });

  // iOS reverts the keystroke rather than clamping (EditProfileHeightView.swift:41-45).
  it("reverts a keystroke that goes over the ceiling", () => {
    expect(acceptHeightInput("301", "30")).toBe("30");
    expect(acceptHeightInput("9999", "999")).toBe("999");
  });

  it("lets the field be cleared", () => {
    expect(acceptHeightInput("", "170")).toBe("");
  });

  it("refuses text that isn't digits", () => {
    expect(acceptHeightInput("17a", "17")).toBe("17");
    expect(acceptHeightInput("-5", "5")).toBe("5");
    expect(acceptHeightInput("1.7", "1")).toBe("1");
  });

  // 281 to 300 is typable and then blocks Save: both of iOS's limits are kept, and they differ.
  it("accepts 281, which the Save gate then refuses", () => {
    expect(acceptHeightInput("281", "28")).toBe("281");
    expect(heightIssue(281)).toBe("outOfRange");
  });
});

describe("parseHeight", () => {
  it("reads a number", () => {
    expect(parseHeight("170")).toBe(170);
    expect(parseHeight(" 170 ")).toBe(170);
  });

  it("reads anything else as absent", () => {
    expect(parseHeight("")).toBeNull();
    expect(parseHeight("   ")).toBeNull();
    expect(parseHeight("tall")).toBeNull();
    expect(parseHeight("1.7")).toBeNull();
  });
});

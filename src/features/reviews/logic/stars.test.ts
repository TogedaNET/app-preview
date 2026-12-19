import { describe, expect, it } from "vitest";
import { canSubmitRating, showsRatingWarning, starCount } from "./stars";

describe("starCount (ReviewProfileView.swift:86, :211)", () => {
  it("rounds, as iOS's Int(round(rating)) does", () => {
    expect(starCount(4.4)).toBe(4);
    expect(starCount(4.5)).toBe(5);
    expect(starCount(4.6)).toBe(5);
    expect(starCount(0.4)).toBe(0);
    expect(starCount(0.5)).toBe(1);
  });

  it("is 0 when nobody has rated them (averageRating is optional)", () => {
    expect(starCount(null)).toBe(0);
    expect(starCount(undefined)).toBe(0);
    expect(starCount(Number.NaN)).toBe(0);
  });

  it("clamps a value from outside the 0-5 range", () => {
    expect(starCount(-3)).toBe(0);
    expect(starCount(9)).toBe(5);
  });

  it("fills every star at 5", () => {
    expect(starCount(5)).toBe(5);
  });
});

describe("canSubmitRating (EventReviewView.swift:65)", () => {
  it("is false until a star is picked", () => {
    expect(canSubmitRating(0)).toBe(false);
  });

  it("is true for 1 to 5", () => {
    expect([1, 2, 3, 4, 5].map(canSubmitRating)).toEqual([true, true, true, true, true]);
  });

  it("refuses anything that is not one of the five stars", () => {
    expect(canSubmitRating(6)).toBe(false);
    expect(canSubmitRating(-1)).toBe(false);
    expect(canSubmitRating(3.5)).toBe(false);
  });
});

describe("showsRatingWarning (EventReviewView.swift:40, :98 — adaptation A4)", () => {
  it("says nothing before Next is pressed", () => {
    expect(showsRatingWarning(false, 0)).toBe(false);
  });

  it("appears once Next is pressed with no rating", () => {
    expect(showsRatingWarning(true, 0)).toBe(true);
  });

  it("stays shown on a second press, where iOS toggles it away", () => {
    expect(showsRatingWarning(true, 0)).toBe(true);
  });

  it("goes the moment a star is picked", () => {
    expect(showsRatingWarning(true, 3)).toBe(false);
  });
});

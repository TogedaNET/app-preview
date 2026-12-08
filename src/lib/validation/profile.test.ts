import { describe, expect, it } from "vitest";
import {
  birthDateIssue,
  birthDateToUtcNoon,
  isCalendarDate,
  isValidBirthDate,
  isValidName,
  nameIssue,
} from "./profile";

// iOS has no unit tests for `Checkers.swift`, so these cases come from the rules in
// `ios-port/onboarding/SPEC.md` (Rules 1-9, 15, 19, 22, 28). "Today" is pinned wherever the
// answer depends on it.
const TODAY = new Date("2026-12-08T09:30:00Z");

describe("isValidName", () => {
  it("wants 3+ letters after trimming, in any alphabet", () => {
    expect(isValidName("Ana")).toBe(true);
    expect(isValidName("  Ana  ")).toBe(true);
    expect(isValidName("Мария")).toBe(true);
    expect(isValidName("Mary Ann")).toBe(true);
    expect(isValidName("Al")).toBe(false);
    expect(isValidName("   ")).toBe(false);
    expect(isValidName("")).toBe(false);
  });

  it("accepts a name with combining marks, composed or decomposed", () => {
    // The old `containsOnlyLetters` was missing \p{M}, so the decomposed form failed.
    expect(isValidName("José")).toBe(true);
    expect(isValidName("José")).toBe(true);
    expect(isValidName("Zoë")).toBe(true);
  });

  it("rejects digits, hyphens and apostrophes, as iOS's live rule does", () => {
    expect(isValidName("Ana2")).toBe(false);
    expect(isValidName("Anne-Marie")).toBe(false);
    expect(isValidName("O'Brien")).toBe(false);
    expect(isValidName("Ana!")).toBe(false);
  });

  it("stops at 100 characters", () => {
    expect(isValidName("a".repeat(100))).toBe(true);
    expect(isValidName("a".repeat(101))).toBe(false);
  });
});

describe("nameIssue", () => {
  it("reports the short field before the letters rule, as iOS orders them", () => {
    expect(nameIssue("Ana", "Lee")).toBe(null);
    expect(nameIssue("Al", "Lee")).toBe("tooShort");
    expect(nameIssue("Ana", "Le")).toBe("tooShort");
    expect(nameIssue("Al", "Lee2")).toBe("tooShort");
    expect(nameIssue("Ana2", "Lee")).toBe("notLetters");
    expect(nameIssue("Ana", "Lee-Smith")).toBe("notLetters");
  });
});

describe("isCalendarDate", () => {
  it("needs exactly 2, 2 and 4 digits", () => {
    expect(isCalendarDate({ day: "01", month: "01", year: "2000" })).toBe(true);
    expect(isCalendarDate({ day: "1", month: "01", year: "2000" })).toBe(false);
    expect(isCalendarDate({ day: "01", month: "1", year: "2000" })).toBe(false);
    expect(isCalendarDate({ day: "01", month: "01", year: "200" })).toBe(false);
    expect(isCalendarDate({ day: "", month: "", year: "" })).toBe(false);
    expect(isCalendarDate({ day: "0x", month: "01", year: "2000" })).toBe(false);
  });

  it("accepts only days that exist", () => {
    expect(isCalendarDate({ day: "29", month: "02", year: "2024" })).toBe(true);
    expect(isCalendarDate({ day: "29", month: "02", year: "2023" })).toBe(false);
    expect(isCalendarDate({ day: "31", month: "04", year: "2000" })).toBe(false);
    expect(isCalendarDate({ day: "31", month: "12", year: "2000" })).toBe(true);
    expect(isCalendarDate({ day: "00", month: "01", year: "2000" })).toBe(false);
    expect(isCalendarDate({ day: "01", month: "00", year: "2000" })).toBe(false);
    expect(isCalendarDate({ day: "01", month: "13", year: "2000" })).toBe(false);
  });
});

describe("birthDateIssue", () => {
  it("reports an impossible date first", () => {
    expect(birthDateIssue({ day: "31", month: "02", year: "2000" }, TODAY)).toBe("invalid");
    expect(birthDateIssue({ day: "1", month: "1", year: "2000" }, TODAY)).toBe("invalid");
  });

  it("is 18 from the 18th birthday on", () => {
    expect(birthDateIssue({ day: "08", month: "12", year: "2008" }, TODAY)).toBe(null);
    expect(birthDateIssue({ day: "09", month: "12", year: "2008" }, TODAY)).toBe("tooYoung");
    expect(birthDateIssue({ day: "07", month: "12", year: "2008" }, TODAY)).toBe(null);
  });

  it("allows 120 years to the day and not a day more", () => {
    expect(birthDateIssue({ day: "08", month: "12", year: "1906" }, TODAY)).toBe(null);
    expect(birthDateIssue({ day: "07", month: "12", year: "1906" }, TODAY)).toBe("tooOld");
  });

  it("passes an ordinary birth date", () => {
    expect(birthDateIssue({ day: "14", month: "03", year: "1998" }, TODAY)).toBe(null);
  });
});

describe("birthDateToUtcNoon", () => {
  it("sends noon UTC, so the day survives every time zone", () => {
    expect(birthDateToUtcNoon({ day: "14", month: "03", year: "1998" })).toBe(
      "1998-03-14T12:00:00Z",
    );
  });

  it("gives null for anything it would have to guess at", () => {
    expect(birthDateToUtcNoon({ day: "1", month: "3", year: "1998" })).toBe(null);
    expect(birthDateToUtcNoon({ day: "31", month: "02", year: "1998" })).toBe(null);
  });
});

describe("isValidBirthDate", () => {
  it("accepts what the browser sends and nothing else", () => {
    expect(isValidBirthDate("1998-03-14T12:00:00Z", TODAY)).toBe(true);
    expect(isValidBirthDate("1998-03-14", TODAY)).toBe(false);
    expect(isValidBirthDate("1998-03-14T00:00:00Z", TODAY)).toBe(false);
    expect(isValidBirthDate("1998-03-14T12:00:00.000Z", TODAY)).toBe(false);
    expect(isValidBirthDate("1998-03-14T12:00:00+02:00", TODAY)).toBe(false);
    expect(isValidBirthDate("", TODAY)).toBe(false);
  });

  it("re-checks the calendar and both age bounds", () => {
    expect(isValidBirthDate("1998-02-31T12:00:00Z", TODAY)).toBe(false);
    expect(isValidBirthDate("2008-12-09T12:00:00Z", TODAY)).toBe(false);
    expect(isValidBirthDate("2008-12-08T12:00:00Z", TODAY)).toBe(true);
    expect(isValidBirthDate("1906-12-07T12:00:00Z", TODAY)).toBe(false);
  });

  it("works without a pinned today", () => {
    const year = new Date().getUTCFullYear() - 30;
    expect(isValidBirthDate(`${year}-06-15T12:00:00Z`)).toBe(true);
  });
});

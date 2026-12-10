import { describe, expect, it } from "vitest";
import {
  formatDateAndTime,
  formatDeadline,
  formatFullDate,
  formatLongDate,
  formatShortDate,
  isToday,
  parseCalendarDate,
  parseDate,
} from "./dates";

describe("dates", () => {
  it("formats d MMM yyyy and d MMM with Sep, never Sept", () => {
    const date = new Date(2026, 8, 3, 15, 0);
    expect(formatLongDate(date)).toBe("3 Sep 2026");
    expect(formatShortDate(date)).toBe("3 Sep");
  });
  it("reads a calendar date as that local day, whatever the time zone", () => {
    const date = parseCalendarDate("2026-12-15");
    expect(date && formatLongDate(date)).toBe("15 Dec 2026");
    expect(parseCalendarDate("2026-02-31")).toBeNull();
    expect(parseCalendarDate("15.12.2026")).toBeNull();
  });
  it("shows the raw deadline when it can't be read (iOS)", () => {
    expect(formatDeadline("2026-12-15")).toBe("15 Dec 2026");
    expect(formatDeadline("soon")).toBe("soon");
  });
});

describe("parseDate", () => {
  it("reads a backend date-time and refuses what isn't one", () => {
    expect(parseDate("2026-12-05T17:30:00Z")?.toISOString()).toBe("2026-12-05T17:30:00.000Z");
    expect(parseDate(undefined)).toBeNull();
    expect(parseDate(null)).toBeNull();
    expect(parseDate("")).toBeNull();
    expect(parseDate("not a date")).toBeNull();
  });
});

describe("formatShortDate", () => {
  it("writes d MMM", () => {
    expect(formatShortDate(new Date(2026, 11, 12, 18, 0))).toBe("12 Dec");
    expect(formatShortDate(new Date(2026, 8, 3))).toBe("3 Sep");
  });
});

describe("formatFullDate", () => {
  it("writes the weekday, day, month and year in en-GB", () => {
    const iso = new Date(2026, 11, 5, 12, 0).toISOString();
    expect(formatFullDate(iso)).toBe(new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(2026, 11, 5, 12, 0)));
    expect(formatFullDate(iso)).toContain("December 2026");
  });
});

describe("isToday", () => {
  it("is true only on today's calendar day", () => {
    const now = new Date();
    expect(isToday(now.toISOString())).toBe(true);
    expect(isToday(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12).toISOString())).toBe(false);
    expect(isToday(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 12).toISOString())).toBe(false);
  });
});

// iOS formatDateAndTime (Helpers/DateHelpers.swift:49-61). A fixed `now` is passed in rather than
// faked globally, so these cases read the same in any time zone.
describe("formatDateAndTime", () => {
  const now = new Date(2026, 11, 8, 15, 30);

  it("names today and tomorrow, with a 24-hour time", () => {
    expect(formatDateAndTime(new Date(2026, 11, 8, 9, 5), now)).toBe("Today, 09:05");
    expect(formatDateAndTime(new Date(2026, 11, 8, 0, 0), now)).toBe("Today, 00:00");
    expect(formatDateAndTime(new Date(2026, 11, 9, 23, 0), now)).toBe("Tomorrow, 23:00");
  });

  it("writes any other day as dd.MM.yyyy", () => {
    expect(formatDateAndTime(new Date(2027, 0, 2, 14, 30), now)).toBe("02.01.2027, 14:30");
    expect(formatDateAndTime(new Date(2026, 11, 7, 8, 0), now)).toBe("07.12.2026, 08:00");
  });

  it("crosses a month and a year end rather than reading them as tomorrow", () => {
    const newYearsEve = new Date(2026, 11, 31, 22, 15);
    expect(formatDateAndTime(new Date(2027, 0, 1, 10, 0), newYearsEve)).toBe("Tomorrow, 10:00");
    expect(formatDateAndTime(new Date(2027, 0, 2, 10, 0), newYearsEve)).toBe("02.01.2027, 10:00");
  });
});

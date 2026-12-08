import { describe, expect, it } from "vitest";
import { formatCardDate, formatDeadline, formatFullDate, formatLongDate, formatShortDate, isToday, parseCalendarDate, parseDate } from "./dates";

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

describe("formatCardDate (iOS separateDateAndTime)", () => {
  const now = new Date(2026, 11, 8, 10, 0);

  it("says Today and Tomorrow", () => {
    expect(formatCardDate(new Date(2026, 11, 8, 23, 59), now)).toBe("Today");
    expect(formatCardDate(new Date(2026, 11, 9, 0, 1), now)).toBe("Tomorrow");
  });

  it("drops the year inside this year and keeps it outside", () => {
    expect(formatCardDate(new Date(2026, 11, 25), now)).toBe("25 Dec");
    expect(formatCardDate(new Date(2027, 0, 3), now)).toBe("3 Jan 2027");
    expect(formatCardDate(new Date(2025, 11, 25), now)).toBe("25 Dec 2025");
  });

  it("crosses a year boundary into tomorrow", () => {
    const newYearsEve = new Date(2026, 11, 31, 10, 0);
    expect(formatCardDate(new Date(2027, 0, 1), newYearsEve)).toBe("Tomorrow");
  });

  it("calls a date already past by its day, not Today", () => {
    expect(formatCardDate(new Date(2026, 11, 1), now)).toBe("1 Dec");
  });
});

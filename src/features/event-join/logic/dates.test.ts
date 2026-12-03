import { describe, expect, it } from "vitest";
import { dateAndTime, summaryDateText, welcomeDateLines } from "./dates";

const now = new Date(2026, 10, 30, 12, 0);

describe("dateAndTime", () => {
  it("says Today, Tomorrow, dd.MM or dd.MM.yyyy", () => {
    expect(dateAndTime(new Date(2026, 10, 30, 18, 30), now)).toEqual({ date: "Today", time: "18:30" });
    expect(dateAndTime(new Date(2026, 11, 1, 9, 5), now)).toEqual({ date: "Tomorrow", time: "09:05" });
    expect(dateAndTime(new Date(2026, 11, 5, 18, 0), now).date).toBe("05.12");
    expect(dateAndTime(new Date(2027, 0, 2, 18, 0), now).date).toBe("02.01.2027");
  });
  it("has Any day without a date", () => {
    expect(summaryDateText(undefined, now)).toBe("Any day");
    expect(summaryDateText(new Date(2026, 10, 30, 18, 30).toISOString(), now)).toBe("Today · 18:30");
  });
  it("writes the welcome's date block", () => {
    expect(welcomeDateLines(undefined, undefined, now)).toEqual({ title: "Any Day", subtitle: "There is no fixed Date&Time." });
    const from = new Date(2026, 11, 5, 18, 0).toISOString();
    expect(welcomeDateLines(from, new Date(2026, 11, 5, 21, 0).toISOString(), now)).toEqual({ title: "05.12", subtitle: "18:00 - 21:00" });
    expect(welcomeDateLines(from, new Date(2026, 11, 6, 2, 0).toISOString(), now).title).toBe("05.12 - 06.12");
  });
});

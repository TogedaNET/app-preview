import { describe, expect, it } from "vitest";
import { summaryDateText, welcomeDateLines } from "./dates";

const now = new Date(2026, 10, 30, 12, 0);

describe("the join sheets' dates", () => {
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

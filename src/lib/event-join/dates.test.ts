import { describe, expect, it } from "vitest";
import { googleCalendarUrl, icsFile, utcStamp } from "./calendar";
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

describe("calendar", () => {
  const event = {
    id: "e 1",
    title: "Ticket test, night",
    location: "Bar; Sofia",
    fromDate: "2026-12-05T17:30:00Z",
    toDate: undefined,
    description: undefined,
  };
  it("stamps UTC like iOS", () => {
    expect(utcStamp(new Date("2026-12-05T17:30:00Z"))).toBe("20261205T173000Z");
  });
  it("builds the Google link with an hour by default", () => {
    const url = new URL(googleCalendarUrl(event) ?? "");
    expect(url.searchParams.get("dates")).toBe("20261205T173000Z/20261205T183000Z");
    expect(url.searchParams.get("details")).toBe("Event in Togeda.\n\nEvent link: https://app.togeda.net/in-app/event?id=e%201");
    expect(googleCalendarUrl({ ...event, fromDate: undefined })).toBeNull();
  });
  it("escapes the .ics text", () => {
    const ics = icsFile(event, new Date("2026-11-30T12:00:00Z")) ?? "";
    expect(ics).toContain("SUMMARY:Ticket test\\, night");
    expect(ics).toContain("LOCATION:Bar\\; Sofia");
    expect(ics).toContain("DTEND:20261205T183000Z");
    expect(ics.split("\r\n").every((line) => line.length <= 75)).toBe(true);
  });
  it("never lets host text start a new line", () => {
    const ics = icsFile({ ...event, description: "a\rDTSTART:bad\nb" }, new Date("2026-11-30T12:00:00Z")) ?? "";
    expect(ics).not.toMatch(/\rDTSTART:bad/);
    expect(ics).toContain("a\\nDTSTART:bad\\nb");
  });
});

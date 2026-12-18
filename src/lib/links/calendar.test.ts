import { describe, expect, it } from "vitest";
import { googleCalendarUrl, icsFile, utcStamp } from "./calendar";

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
  it("folds at 75 octets, not 75 characters", () => {
    const ics = icsFile({ ...event, description: "Да ".repeat(80) }, new Date("2026-11-30T12:00:00Z")) ?? "";
    expect(ics.split("\r\n").every((line) => new TextEncoder().encode(line).length <= 75)).toBe(true);
  });
  it("never splits a character in half", () => {
    const ics = icsFile({ ...event, title: "🎉".repeat(40), description: "🎉".repeat(40) }, new Date("2026-11-30T12:00:00Z")) ?? "";
    expect(ics).not.toContain("\uFFFD");
    // A lone surrogate is what a split emoji leaves behind.
    expect(ics).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/);
    expect(ics.split("\r\n").every((line) => new TextEncoder().encode(line).length <= 75)).toBe(true);
  });
  it("never lets host text start a new line", () => {
    const ics = icsFile({ ...event, description: "a\rDTSTART:bad\nb" }, new Date("2026-11-30T12:00:00Z")) ?? "";
    expect(ics).not.toMatch(/\rDTSTART:bad/);
    expect(ics).toContain("a\\nDTSTART:bad\\nb");
  });
});

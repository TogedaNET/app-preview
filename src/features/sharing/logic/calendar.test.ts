import { describe, expect, it } from "vitest";
import type { EventViewer } from "~/lib/app-api/types/events";
import { hasCalendarEntry, icsFileName, toCalendarEvent } from "./calendar";

const event = (over: Partial<EventViewer> = {}): EventViewer => ({
  id: "e1",
  title: "Run club",
  hostFirstName: "Ada",
  status: "NOT_STARTED",
  currentUserStatus: "NOT_PARTICIPATING",
  currentUserArrivalStatus: "NONE",
  askToJoin: false,
  payment: 0,
  toPayment: undefined,
  currency: undefined,
  maximumPeople: undefined,
  participantsCount: 3,
  allowJoinAfterStart: undefined,
  needsLocationalConfirmation: false,
  fromDate: "2026-12-20T18:00:00Z",
  toDate: "2026-12-20T20:00:00Z",
  description: "Bring water.",
  bannedForCurrentUser: undefined,
  clubId: undefined,
  ownerPaysStripeFee: undefined,
  image: null,
  place: "Sofia, Bulgaria",
  venue: { name: "Secret Bar", address: "12 Hidden St" },
  requiredTierIds: [],
  isOwner: false,
  clubBannedForCurrentUser: false,
  ...over,
});

describe("toCalendarEvent", () => {
  it("uses the venue's name when the viewer may see it", () => {
    expect(toCalendarEvent(event()).location).toBe("Secret Bar");
  });

  it("falls back to the city for an ask-to-join event the viewer hasn't joined", () => {
    expect(toCalendarEvent(event({ askToJoin: true, venue: null })).location).toBe("Sofia, Bulgaria");
  });

  it("passes the id, title, dates and description through", () => {
    expect(toCalendarEvent(event())).toEqual({
      id: "e1",
      title: "Run club",
      location: "Secret Bar",
      fromDate: "2026-12-20T18:00:00Z",
      toDate: "2026-12-20T20:00:00Z",
      description: "Bring water.",
    });
  });
});

describe("hasCalendarEntry", () => {
  it("is true for an event with a start date", () => {
    expect(hasCalendarEntry(toCalendarEvent(event()))).toBe(true);
  });

  it("is true with a start but no end (the end becomes an hour later)", () => {
    expect(hasCalendarEntry(toCalendarEvent(event({ toDate: undefined })))).toBe(true);
  });

  it("is false for an Any Day event", () => {
    expect(hasCalendarEntry(toCalendarEvent(event({ fromDate: undefined, toDate: undefined })))).toBe(false);
  });
});

describe("icsFileName", () => {
  it("keeps words, spaces and hyphens", () => {
    expect(icsFileName("Ticket test, night")).toBe("Ticket test night.ics");
    expect(icsFileName("Five-a-side 2026")).toBe("Five-a-side 2026.ics");
  });

  it("falls back to 'event' when nothing is left", () => {
    expect(icsFileName("  ")).toBe("event.ics");
    expect(icsFileName("🎉")).toBe("event.ics");
    expect(icsFileName("")).toBe("event.ics");
  });

  it("leaves nothing that could steer a path", () => {
    const name = icsFileName("../../etc/passwd");
    expect(name).toBe("etcpasswd.ics");
    expect(name.slice(0, -4)).not.toMatch(/[./\\]/);
  });
});

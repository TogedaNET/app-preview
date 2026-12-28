// The event page's rows. iOS has no unit tests for `AllEventTabsView`, so these cases come from the
// view itself (`AllEventTabsView.swift:83-427`) and from the spec in `ios-port/event-page/SPEC.md`.
import { describe, expect, it } from "vitest";
import {
  checkInWithoutLocation,
  eventAccessRow,
  eventDateRow,
  eventLocationRow,
  eventPriceRow,
  marksOtherPeople,
  participantsSubtitle,
  participantsTitle,
} from "./rows";

const NOW = new Date(2026, 4, 20, 9, 0);
const at = (day: number, hour: number, minute = 0) => new Date(2026, 4, day, hour, minute);

describe("eventDateRow", () => {
  it("says Any Day when the event has no date", () => {
    expect(eventDateRow(null, null, NOW)).toEqual({
      title: "Any Day",
      subtitle: "There is no fixed Date&Time.",
    });
    expect(eventDateRow(null, at(21, 18), NOW)).toEqual({
      title: "Any Day",
      subtitle: "There is no fixed Date&Time.",
    });
  });

  it("shows one date and one time when there is no end", () => {
    expect(eventDateRow(at(20, 18, 30), null, NOW)).toEqual({ title: "Today", subtitle: "18:30" });
    expect(eventDateRow(at(24, 9, 5), null, NOW)).toEqual({ title: "24.05", subtitle: "09:05" });
  });

  it("shows the date once when both ends fall on it", () => {
    expect(eventDateRow(at(20, 20), at(20, 23), NOW)).toEqual({
      title: "Today",
      subtitle: "20:00 - 23:00",
    });
    expect(eventDateRow(at(24, 20), at(24, 23), NOW)).toEqual({
      title: "24.05",
      subtitle: "20:00 - 23:00",
    });
  });

  it("shows both dates when the event runs over midnight", () => {
    expect(eventDateRow(at(20, 22), at(21, 2), NOW)).toEqual({
      title: "Today - Tomorrow",
      subtitle: "22:00 - 02:00",
    });
  });

  it("keeps the year for a date in another year", () => {
    expect(eventDateRow(new Date(2027, 0, 3, 19, 0), null, NOW)).toEqual({
      title: "03.01.2027",
      subtitle: "19:00",
    });
  });
});

describe("eventLocationRow", () => {
  const location = {
    name: "Sofia, Bulgaria",
    address: "bul. Vitosha 1",
    city: "Sofia",
    state: "Sofia-grad",
    country: "Bulgaria",
    latitude: 42.69,
    longitude: 23.32,
  };

  it("shows the address to someone who may see it", () => {
    expect(eventLocationRow(location, true)).toEqual({
      title: "Sofia, Sofia-grad, Bulgaria",
      subtitle: "bul. Vitosha 1",
    });
  });

  it("falls back to the place's name when there is no address", () => {
    expect(eventLocationRow({ ...location, address: undefined }, true).subtitle).toBe("Sofia, Bulgaria");
  });

  it("promises the address instead when the viewer isn't in", () => {
    expect(eventLocationRow(location, false)).toEqual({
      title: "Sofia, Sofia-grad, Bulgaria",
      subtitle: "The exact location will be revealed upon joining.",
    });
  });
});

describe("the participants row", () => {
  it("shows the cap when there is one", () => {
    expect(participantsTitle(12, 30)).toBe("Participants 12/30");
    expect(participantsTitle(12, null)).toBe("Participants 12");
    expect(participantsTitle(1500, 2000)).toBe("Participants 1.5K/2.0K");
  });

  it("writes the mutuals and the waiting list as iOS does", () => {
    expect(participantsSubtitle(3, 2)).toBe("3 Mutuals · 2 Waiting");
    expect(participantsSubtitle(1, 0)).toBe("1 Mutual");
    expect(participantsSubtitle(0, 2)).toBe("2 Waiting");
    expect(participantsSubtitle(0, 0)).toBe("0 Mutual");
    expect(participantsSubtitle(2, 0)).toBe("2 Mutuals");
  });
});

describe("eventAccessRow", () => {
  it("explains an open public event", () => {
    expect(eventAccessRow("PUBLIC", false)).toEqual({
      title: "Public",
      subtitle: "Everyone can join the event.",
    });
  });

  it("explains a public event that asks", () => {
    expect(eventAccessRow("PUBLIC", true)).toEqual({
      title: "Public (Ask To Join)",
      subtitle: "This event is open to the public, but you'll need approval from the organizer to join.",
    });
  });

  it("explains a private event", () => {
    expect(eventAccessRow("PRIVATE", false)).toEqual({
      title: "Private",
      subtitle: "Only invited guests can join this event.",
    });
    expect(eventAccessRow("PRIVATE", true).title).toBe("Private (Ask To Join)");
  });
});

describe("eventPriceRow", () => {
  it("says Free when nothing is charged", () => {
    expect(eventPriceRow({ payment: 0, toPayment: undefined, currencySymbol: "€" })).toEqual({
      title: "Free",
      subtitle: "No payment required",
    });
  });

  it("shows a flat price with two decimals and a space", () => {
    expect(eventPriceRow({ payment: 20, toPayment: undefined, currencySymbol: "€" })).toEqual({
      title: "Paid",
      subtitle: "€ 20.00 per person",
    });
    expect(eventPriceRow({ payment: 12.5, toPayment: undefined, currencySymbol: "£" }).subtitle).toBe(
      "£ 12.50 per person",
    );
  });

  it("shows a ticket range", () => {
    expect(eventPriceRow({ payment: 10, toPayment: 25, currencySymbol: "€" })).toEqual({
      title: "Tickets",
      subtitle: "€10 – €25 per person",
    });
  });

  it("shows one ticket price when every ticket costs the same", () => {
    expect(eventPriceRow({ payment: 10, toPayment: 10, currencySymbol: "€" }).subtitle).toBe(
      "€10 per person",
    );
  });
});

describe("the check-in row", () => {
  it("names the host in the location-off copy", () => {
    expect(checkInWithoutLocation("Boris")).toEqual([
      "You can't check in yourself. At the venue, ask ",
      "Boris",
      " or a co-host to mark you as arrived, or you may be marked as a no-show.",
    ]);
  });

  it("leaves hosts out of the location-off note", () => {
    expect(marksOtherPeople("HOST")).toBe(true);
    expect(marksOtherPeople("CO_HOST")).toBe(true);
    expect(marksOtherPeople("NORMAL")).toBe(false);
    expect(marksOtherPeople(undefined)).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import type { EventTicket, TicketFeeResponse, TicketOrderLine } from "~/lib/api/types";
import type { GateClub } from "~/features/club-membership/logic/gate";
import { HOLD_MINUTES } from "~/features/tickets/logic/hold";
import {
  type CheckInLocation,
  type JoinFacts,
  type JoinPage,
  activeTickets,
  assumeJoined,
  assumeLeft,
  blockedReason,
  buyerStatus,
  buyerTotal,
  canAddTicket,
  canDelete,
  continueTitle,
  detailsCopy,
  estimatedTax,
  eventPageButton,
  isCompactSheet,
  isFreeOrder,
  joinNotices,
  joinSteps,
  lineNote,
  lineOriginalSubtotal,
  memberDiscountTag,
  memberDiscountTicket,
  memberPriceNote,
  oneTicketMax,
  outcomeAfter,
  pageTitle,
  payTitle,
  progress,
  promoNote,
  purchaseBlockedLabel,
  sheetEntry,
  showsExactVenue,
} from "./rules";

const now = new Date(2026, 10, 30, 12, 0, 0);
const past = new Date(2026, 10, 30, 10, 0, 0).toISOString();
const future = new Date(2026, 11, 5, 18, 0, 0).toISOString();

const event = (over: Partial<JoinFacts> = {}): JoinFacts => ({
  status: "NOT_STARTED",
  currentUserStatus: "NOT_PARTICIPATING",
  currentUserArrivalStatus: "NONE",
  askToJoin: false,
  payment: 0,
  toPayment: undefined,
  maximumPeople: undefined,
  participantsCount: 3,
  allowJoinAfterStart: undefined,
  needsLocationalConfirmation: false,
  fromDate: future,
  bannedForCurrentUser: undefined,
  clubId: undefined,
  requiredTierIds: [],
  ...over,
});

const ticket = (over: Partial<EventTicket> = {}): EventTicket => ({
  id: "t1",
  name: "VIP",
  price: 20,
  discountedPrice: 20,
  isActive: true,
  onSale: true,
  soldOut: false,
  soldCount: 0,
  sortOrder: 0,
  ...over,
});

const club = (over: Partial<GateClub> = {}): GateClub => ({
  currentUserStatus: "NOT_PARTICIPATING",
  currentUserRole: "NORMAL",
  askToJoin: false,
  subscriptionTierId: null,
  ...over,
});

describe("sheetEntry (R1–R5)", () => {
  it("gives the owner their host page", () => {
    expect(sheetEntry(event(), true, false, now)).toEqual({ kind: "host", action: "delete" });
    expect(sheetEntry(event({ fromDate: undefined }), true, false, now)).toEqual({ kind: "host", action: "start" });
    expect(sheetEntry(event({ fromDate: undefined, status: "HAS_STARTED" }), true, false, now)).toEqual({
      kind: "host",
      action: "stop",
    });
    expect(sheetEntry(event({ status: "HAS_ENDED" }), true, false, now)).toEqual({ kind: "status", status: "ended" });
  });
  it("shows ended, removed, cancel, leave, arrival and you're in", () => {
    expect(sheetEntry(event({ status: "HAS_ENDED" }), false, false, now)).toEqual({ kind: "status", status: "ended" });
    expect(sheetEntry(event({ bannedForCurrentUser: true }), false, false, now)).toEqual({
      kind: "removed",
      message: "You can't join this event again unless the host lets you back in.",
    });
    expect(sheetEntry(event(), false, true, now)?.kind).toBe("removed");
    expect(sheetEntry(event({ currentUserStatus: "IN_QUEUE" }), false, false, now)).toEqual({ kind: "cancelRequest" });
    expect(sheetEntry(event({ currentUserStatus: "PARTICIPATING" }), false, false, now)).toEqual({ kind: "leave" });
    const started = event({ currentUserStatus: "PARTICIPATING", fromDate: past });
    expect(sheetEntry(started, false, false, now)).toEqual({ kind: "status", status: "ongoingJoined" });
    expect(sheetEntry({ ...started, needsLocationalConfirmation: true }, false, false, now)).toEqual({ kind: "confirmArrival" });
    expect(
      sheetEntry({ ...started, needsLocationalConfirmation: true, currentUserArrivalStatus: "ARRIVED" }, false, false, now),
    ).toEqual({ kind: "status", status: "ongoingJoined" });
    expect(sheetEntry(event(), false, false, now)).toBeNull();
  });
});

describe("blockedReason (R9)", () => {
  it("checks ended, then closed after start, then sold out", () => {
    expect(blockedReason(event({ status: "HAS_ENDED", payment: 5, maximumPeople: 1 }), now)).toBe("ended");
    expect(blockedReason(event({ status: "HAS_STARTED" }), now)).toBe("closedAfterStart");
    expect(blockedReason(event({ fromDate: past }), now)).toBe("closedAfterStart");
    expect(blockedReason(event({ fromDate: past, allowJoinAfterStart: true }), now)).toBeNull();
    expect(blockedReason(event({ payment: 5, maximumPeople: 3 }), now)).toBe("soldOut");
    expect(blockedReason(event({ toPayment: 20, payment: 5, maximumPeople: 3 }), now)).toBe("soldOut");
    // A free full event has a waitlist.
    expect(blockedReason(event({ maximumPeople: 3 }), now)).toBeNull();
  });
});

describe("joinSteps (R11)", () => {
  it("plans free, flat and ticketed events", () => {
    expect(joinSteps(event(), null, null, now)).toEqual(["details"]);
    expect(joinSteps(event({ payment: 10 }), null, null, now)).toEqual(["checkout"]);
    expect(joinSteps(event({ payment: 5, toPayment: 20 }), null, 3, now)).toEqual(["tickets", "checkout"]);
    expect(joinSteps(event({ payment: 5, toPayment: 5 }), null, 1, now)).toEqual(["checkout"]);
    expect(joinSteps(event({ payment: 5, toPayment: 5 }), null, null, now)).toEqual(["tickets", "checkout"]);
  });
  it("puts the club steps first, but never on a blocked event", () => {
    const gated = event({ clubId: "c", requiredTierIds: ["gold"], payment: 5, toPayment: 20 });
    expect(joinSteps(gated, club({ askToJoin: true }), 2, now)).toEqual(["clubRequest", "tiers", "review", "tickets", "checkout"]);
    expect(joinSteps(gated, club(), 2, now)).toEqual(["tiers", "review", "tickets", "checkout"]);
    expect(joinSteps(gated, club({ currentUserRole: "ADMIN" }), 2, now)).toEqual(["tickets", "checkout"]);
    expect(joinSteps({ ...gated, maximumPeople: 3 }, club(), 2, now)).toEqual(["details"]);
  });
});

describe("progress, compact and titles (R15–R17)", () => {
  const journey = ["tickets", "checkout"] as const;
  it("hides the bar on one-step journeys", () => {
    expect(progress(["details"], [{ kind: "details" }])).toBeNull();
  });
  it("follows the latest join step, so How it works keeps the bar", () => {
    const stack: JoinPage[] = [{ kind: "tickets" }, { kind: "checkout" }, { kind: "askToJoinInfo" }];
    expect(progress(journey, stack)).toEqual({ step: 2, count: 2 });
    expect(progress(journey, [{ kind: "tickets" }])).toEqual({ step: 1, count: 2 });
  });
  it("fills on a result, which ends the journey", () => {
    expect(progress(journey, [{ kind: "result", outcome: "requestedPaid" }])).toEqual({ step: 2, count: 2 });
    expect(progress(journey, [{ kind: "result", outcome: "waitlisted" }])).toEqual({ step: 2, count: 2 });
  });
  it("is compact only on one-page sheets", () => {
    expect(isCompactSheet({ kind: "details" }, ["details"])).toBe(true);
    expect(isCompactSheet({ kind: "checkout" }, ["checkout"])).toBe(false);
    expect(isCompactSheet({ kind: "leave" }, [])).toBe(true);
    expect(isCompactSheet({ kind: "result", outcome: "waitlisted" }, ["tickets", "checkout"])).toBe(false);
  });
  it("has the iOS titles", () => {
    expect(pageTitle({ kind: "clubRequest" })).toBe("Club approval");
    expect(pageTitle({ kind: "tiers" })).toBe("Membership");
    expect(pageTitle({ kind: "askToJoinInfo" })).toBe("How it works");
    expect(pageTitle({ kind: "leave" })).toBe("");
  });
});

describe("outcomeAfter (R25)", () => {
  it("reads the fresh status", () => {
    expect(outcomeAfter({ currentUserStatus: "PARTICIPATING", askToJoin: true }, true)).toBe("joined");
    expect(outcomeAfter({ currentUserStatus: "IN_QUEUE", askToJoin: true }, false)).toBe("requested");
    expect(outcomeAfter({ currentUserStatus: "IN_QUEUE", askToJoin: true }, true)).toBe("requestedPaid");
    expect(outcomeAfter({ currentUserStatus: "IN_QUEUE", askToJoin: false }, false)).toBe("waitlisted");
  });
  it("counts a paid order the webhook hasn't added yet as done", () => {
    expect(outcomeAfter({ currentUserStatus: "NOT_PARTICIPATING", askToJoin: false }, true)).toBe("joined");
    expect(outcomeAfter({ currentUserStatus: "NOT_PARTICIPATING", askToJoin: true }, true)).toBe("requestedPaid");
  });
});

describe("assume (R22, R29)", () => {
  it("queues a request or a full event, else joins", () => {
    expect(assumeJoined(event({ askToJoin: true })).currentUserStatus).toBe("IN_QUEUE");
    expect(assumeJoined(event({ maximumPeople: 3 })).currentUserStatus).toBe("IN_QUEUE");
    expect(assumeJoined(event())).toMatchObject({ currentUserStatus: "PARTICIPATING", participantsCount: 4 });
  });
  it("never goes below zero when leaving", () => {
    expect(assumeLeft(event({ participantsCount: 0 })).participantsCount).toBe(0);
  });
});

describe("joinNotices (R26)", () => {
  const ids = (f: JoinFacts, paid: boolean) => joinNotices(f, paid, now).map((n) => n.id);
  it("orders every notice like iOS", () => {
    const f = event({
      askToJoin: true,
      payment: 5,
      toPayment: 20,
      maximumPeople: 5,
      fromDate: past,
      needsLocationalConfirmation: true,
    });
    expect(ids(f, true)).toEqual(["approval", "spots", "started", "checkin", "location", "noLeave", "hold"]);
    expect(ids(f, false)).toEqual(["approval", "spots", "started", "checkin", "location"]);
  });
  it("links How it works only on a paid request", () => {
    expect(joinNotices(event({ askToJoin: true, payment: 5 }), true, now)[0]?.link).toBe("askToJoinInfo");
    expect(joinNotices(event({ askToJoin: true }), false, now)[0]?.link).toBeUndefined();
  });
  it("says waitlist for a full free event and counts spots up to 5", () => {
    expect(ids(event({ maximumPeople: 3 }), false)).toEqual(["waitlist"]);
    expect(joinNotices(event({ maximumPeople: 4 }), false, now)[0]?.title).toBe("Only 1 spot left");
    expect(joinNotices(event({ maximumPeople: 8 }), false, now)[0]?.title).toBe("Only 5 spots left");
    expect(ids(event({ maximumPeople: 9 }), false)).toEqual([]);
  });
  it("names the hold's length once", () => {
    const hold = joinNotices(event({ toPayment: 20 }), true, now).find((n) => n.id === "hold");
    expect(hold?.message).toBe(`Selecting Pay holds your tickets for ${HOLD_MINUTES} minutes while you pay.`);
  });
});

// iOS passes `locationOff` only from EventJoinDetailsPage, so only a free join shows this variant.
// iOS has no unit tests here; these cases come from EventJoinRules.notices(for:orderIsPaid:locationOff:).
describe("the check-in notice when location is off (iOS locationOff)", () => {
  const checkIn = event({ needsLocationalConfirmation: true });
  const off = { locationOff: true, hostFirstName: "Boris" };
  const checkin = (f: JoinFacts, paid: boolean, at?: CheckInLocation) =>
    joinNotices(f, paid, now, at).find((n) => n.id === "checkin");

  it("asks the host to mark the arrival, naming them in bold", () => {
    expect(checkin(checkIn, false, off)).toEqual({
      id: "checkin",
      tint: "amber",
      title: "Check-in at the venue",
      message:
        "Your location is off, so you can't check in yourself. At the event, ask **Boris** or a co-host to mark you as arrived, or you may be marked as a no-show.",
    });
  });
  it("keeps the ordinary notice while location is allowed, or not read yet", () => {
    const ordinary = {
      id: "checkin",
      tint: "emerald",
      title: "Check-in at the venue",
      message:
        "When the event starts, confirm your arrival from the event page within 50 m of the location. This needs location access.",
    };
    expect(checkin(checkIn, false, { locationOff: false, hostFirstName: "Boris" })).toEqual(ordinary);
    expect(checkin(checkIn, false)).toEqual(ordinary);
  });
  it("keeps its id, so it stays in iOS's order either way", () => {
    const f = event({ askToJoin: true, needsLocationalConfirmation: true });
    expect(joinNotices(f, false, now, off).map((n) => n.id)).toEqual(["approval", "checkin", "location"]);
  });
  it("says nothing when the event doesn't ask for a check-in", () => {
    expect(checkin(event(), false, off)).toBeUndefined();
  });
  it("is the paid order's wording too, since a priced order never passes locationOff", () => {
    expect(checkin(event({ needsLocationalConfirmation: true, toPayment: 20 }), true)?.tint).toBe("emerald");
  });
});

describe("details copy", () => {
  it("picks request, waitlist or free", () => {
    expect(detailsCopy(event({ askToJoin: true, maximumPeople: 3 })).action).toBe("Request to Join");
    expect(detailsCopy(event({ maximumPeople: 3 })).action).toBe("Join Waitlist");
    expect(detailsCopy(event())).toMatchObject({ action: "Join", processing: "Joining…" });
  });
});

describe("purchaseBlockedLabel (R45)", () => {
  it("checks in iOS's order", () => {
    expect(purchaseBlockedLabel(event({ currentUserStatus: "PARTICIPATING" }), now)).toBe("Joined");
    expect(purchaseBlockedLabel(event({ currentUserStatus: "IN_QUEUE" }), now)).toBe("Requested");
    expect(purchaseBlockedLabel(event({ status: "HAS_ENDED" }), now)).toBe("Payment Locked");
    expect(purchaseBlockedLabel(event({ fromDate: past, allowJoinAfterStart: false }), now)).toBe("Ongoing");
    // Only an explicit false locks it here.
    expect(purchaseBlockedLabel(event({ fromDate: past }), now)).toBeNull();
    expect(purchaseBlockedLabel(event({ maximumPeople: 3 }), now)).toBe("Payment Locked");
    expect(purchaseBlockedLabel(event(), now)).toBeNull();
  });
});

describe("ticket picking (R46–R48)", () => {
  it("keeps active tickets in the host's order", () => {
    const list = activeTickets([ticket({ id: "b", sortOrder: 2 }), ticket({ id: "x", isActive: false }), ticket({ id: "a", sortOrder: 1 })]);
    expect(list.map((t) => t.id)).toEqual(["a", "b"]);
  });
  it("caps + at 10, the stock and the places left", () => {
    expect(canAddTicket(ticket(), 9, 9, event())).toBe(true);
    expect(canAddTicket(ticket(), 10, 10, event())).toBe(false);
    expect(canAddTicket(ticket({ remaining: 2 }), 2, 2, event())).toBe(false);
    expect(canAddTicket(ticket(), 1, 2, event({ maximumPeople: 5, participantsCount: 3 }))).toBe(false);
    expect(canAddTicket(ticket(), 0, 1, event({ maximumPeople: 5, participantsCount: 3 }))).toBe(true);
  });
  it("gives the one-ticket checkout at least 1", () => {
    expect(oneTicketMax(ticket({ remaining: 3 }), event())).toBe(3);
    expect(oneTicketMax(ticket(), event({ maximumPeople: 3, participantsCount: 3 }))).toBe(1);
    expect(oneTicketMax(ticket(), event())).toBe(10);
  });
});

describe("member discount (R50–R51)", () => {
  const a = ticket({ id: "a", price: 20, discountedPrice: 16, sortOrder: 0 });
  const b = ticket({ id: "b", price: 40, discountedPrice: 36, sortOrder: 1 });
  const c = ticket({ id: "c", price: 10, discountedPrice: 0, sortOrder: 2 });
  it("tags the picked ticket with the biggest saving, ties to the dearer one", () => {
    expect(memberDiscountTicket([a, b, c], { a: 1, b: 1 })?.id).toBe("b");
    expect(memberDiscountTicket([a, b, c], { a: 1, b: 1, c: 1 })?.id).toBe("c");
    expect(memberDiscountTicket([a, b, c], {})).toBeNull();
    const twin = ticket({ id: "d", price: 20, discountedPrice: 16, sortOrder: 5 });
    expect(memberDiscountTicket([twin, a], { a: 1, d: 1 })?.id).toBe("a");
  });
  it("writes the tag and the note", () => {
    expect(memberDiscountTag(20)).toBe("−20% on 1");
    expect(memberDiscountTag(99.6)).toBe("1 free");
    expect(memberPriceNote(a, "€")).toBe("Member price on **1 VIP** · −€4");
  });
});

describe("buyerStatus (R52)", () => {
  it("shows the first status that applies", () => {
    expect(buyerStatus(ticket({ soldOut: true }), now)).toEqual({ text: "Sold out", tone: "red" });
    expect(buyerStatus(ticket({ onSale: false, salesStartDate: new Date(2026, 11, 12).toISOString() }), now)).toEqual({
      text: "On sale from 12 Dec",
      tone: "amber",
    });
    expect(buyerStatus(ticket({ onSale: false, salesEndDate: past }), now)?.text).toBe("Sales ended");
    expect(buyerStatus(ticket({ onSale: false }), now)?.text).toBe("Not on sale");
    expect(buyerStatus(ticket({ remaining: 8 }), now)?.text).toBe("8 left");
    expect(buyerStatus(ticket(), now)).toBeNull();
  });
});

describe("checkout", () => {
  const fees = { postPrice: 90, stripeFee: 3, togedaFee: 2, totalPrice: 95 };
  const quote = (order: Partial<TicketFeeResponse["order"]> = {}, postPrice = 90): TicketFeeResponse => ({
    fees: { ...fees, postPrice },
    order: { lines: [], ...order },
  });
  it("totals with and without host-paid fees (R38)", () => {
    expect(buyerTotal(fees, true)).toBe(90);
    expect(buyerTotal(fees, false)).toBe(95);
    expect(estimatedTax(fees, true)).toBe(0);
    expect(estimatedTax(fees, undefined)).toBe(5);
  });
  it("treats a zero order as free (R60)", () => {
    expect(isFreeOrder(quote({ free: true }))).toBe(true);
    expect(isFreeOrder(quote({}, 0))).toBe(true);
    expect(isFreeOrder(quote())).toBe(false);
  });
  it("explains each line (R62)", () => {
    const line: TicketOrderLine = {
      ticketId: "t",
      ticketName: "VIP",
      quantity: 2,
      unitPrice: 45,
      originalUnitPrice: 50,
      subtotal: 90,
      discounted: true,
      promoted: true,
    };
    expect(lineOriginalSubtotal(line)).toBe(100);
    expect(lineNote(line, "SUMMER10", false, "€")).toBe("€ 45.00 each · Tier discount · SUMMER10");
    expect(lineNote({ ...line, quantity: 1 }, null, true, "€")).toBe("Admin discount");
    expect(lineOriginalSubtotal({ ...line, originalUnitPrice: 45 })).toBeNull();
    expect(lineNote({ ticketId: "t", ticketName: "A", quantity: 1 }, null, false, "€")).toBeNull();
  });
  it("names the pay button (R64)", () => {
    expect(payTitle("€ 95.00", false)).toBe("Pay € 95.00");
    expect(payTitle("€ 95.00", true)).toBe("Pay € 95.00 and Request");
    expect(payTitle(null, false)).toBe("Pay");
  });
  it("explains a code the tier discount beats (R58, R61)", () => {
    const promo = { id: "p", code: "X", discountAmount: 0, discountPercentage: 10 };
    expect(promoNote(quote({ promoCode: promo, tierDiscount: { discountAmount: 5, discountPercentage: 20, tierName: "Gold" } }))).toBe(
      "This code doesn't beat your tier discount.",
    );
    expect(promoNote(quote({ promoCode: promo, tierDiscount: { discountAmount: 5, discountPercentage: 100 } }))).toBe(
      "This code doesn't beat your admin discount.",
    );
    expect(promoNote(quote({ promoCode: { ...promo, discountAmount: 2 } }))).toBeNull();
  });
  it("counts the Continue title", () => {
    expect([0, 1, 3].map(continueTitle)).toEqual(["Continue", "Continue · 1 ticket", "Continue · 3 tickets"]);
  });
  it("refuses delete for a paid event with 2+ participants", () => {
    expect(canDelete(event({ payment: 5, participantsCount: 2 }))).toBe(false);
    expect(canDelete(event({ payment: 5, participantsCount: 1 }))).toBe(true);
    expect(canDelete(event({ participantsCount: 9 }))).toBe(true);
  });
});

describe("eventPageButton (EventView.bottomBar)", () => {
  it("matches the iOS table", () => {
    expect(eventPageButton(event(), false, now)).toEqual({ kind: "sheet", label: "Join" });
    expect(eventPageButton(event({ currentUserStatus: "PARTICIPATING" }), false, now)).toEqual({ kind: "sheet", label: "Leave" });
    expect(eventPageButton(event({ currentUserStatus: "IN_QUEUE" }), false, now)).toEqual({ kind: "sheet", label: "Waiting" });
    expect(eventPageButton(event({ status: "HAS_STARTED" }), false, now)).toEqual({ kind: "sheet", label: "Ongoing" });
    expect(
      eventPageButton(event({ status: "HAS_STARTED", currentUserStatus: "PARTICIPATING", needsLocationalConfirmation: true }), false, now),
    ).toEqual({ kind: "confirmArrival" });
    expect(eventPageButton(event({ status: "HAS_ENDED" }), false, now)).toEqual({ kind: "ended" });
    expect(eventPageButton(event({ bannedForCurrentUser: true }), false, now)).toEqual({ kind: "removed" });
    expect(eventPageButton(event(), true, now)).toEqual({ kind: "sheet", label: "Delete the Event" });
    expect(eventPageButton(event({ fromDate: undefined }), true, now)).toEqual({ kind: "sheet", label: "Start the Event" });
    expect(eventPageButton(event({ status: "HAS_ENDED" }), true, now)).toEqual({ kind: "ended" });
  });
  it("counts an event past its start time as started (EventView.applyFreshPost)", () => {
    expect(eventPageButton(event({ fromDate: past }), false, now)).toEqual({ kind: "sheet", label: "Ongoing" });
    expect(
      eventPageButton(event({ fromDate: past, currentUserStatus: "PARTICIPATING", needsLocationalConfirmation: true }), false, now),
    ).toEqual({ kind: "confirmArrival" });
  });
});

describe("showsExactVenue (AllEventTabsView)", () => {
  it("shows the venue on an event anyone can join", () => {
    expect(showsExactVenue({ askToJoin: false })).toBe(true);
    expect(showsExactVenue({ askToJoin: false, currentUserStatus: "NOT_PARTICIPATING" })).toBe(true);
  });

  it("hides it on an ask-to-join event until you are in", () => {
    expect(showsExactVenue({ askToJoin: true })).toBe(false);
    expect(showsExactVenue({ askToJoin: true, currentUserStatus: "IN_QUEUE" })).toBe(false);
    expect(showsExactVenue({ askToJoin: true, currentUserStatus: "PARTICIPATING" })).toBe(true);
  });

  it("always shows it to the owner", () => {
    expect(showsExactVenue({ askToJoin: true, isOwner: true })).toBe(true);
  });
});

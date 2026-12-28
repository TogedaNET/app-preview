// SPEC rules 22, 31-38: the tickets sheet, from `ParticipantTicketsSheet.swift`.
import { describe, expect, it } from "vitest";
import type { ParticipantRow, ParticipantTicket } from "~/lib/app-api/types/events";
import {
  arrivedCount,
  checkInBody,
  checkInTarget,
  guestsLabel,
  hasArrivalCounts,
  isEdited,
  moveBuyer,
  setArrived,
  showsArrivals,
  stepperBounds,
  ticketCount,
  ticketPillLabel,
  ticketsSubtitle,
} from "./participant-tickets";

const row = (tickets?: ParticipantTicket[], over: Partial<ParticipantRow> = {}): ParticipantRow => ({
  id: "u1",
  firstName: "Ada",
  lastName: "Lovelace",
  userRole: "NORMAL",
  type: "NORMAL",
  locationStatus: "NONE",
  guests: 0,
  ...(tickets ? { tickets } : {}),
  ...over,
});

const vip = (quantity: number, arrivedQuantity?: number): ParticipantTicket => ({
  id: "t1",
  name: "VIP",
  quantity,
  ...(arrivedQuantity === undefined ? {} : { arrivedQuantity }),
});

const standard = (quantity: number, arrivedQuantity?: number): ParticipantTicket => ({
  id: "t2",
  name: "Standard",
  quantity,
  ...(arrivedQuantity === undefined ? {} : { arrivedQuantity }),
});

describe("counting (rule 31)", () => {
  it("adds up the seats and the arrivals", () => {
    const person = row([vip(2, 1), standard(3, 0)]);
    expect(ticketCount(person)).toBe(5);
    expect(arrivedCount(person)).toBe(1);
  });

  it("counts nothing for a row with no tickets", () => {
    expect(ticketCount(row())).toBe(0);
    expect(arrivedCount(row())).toBe(0);
  });

  it("treats a missing arrived count as none", () => {
    expect(arrivedCount(row([vip(2)]))).toBe(0);
  });
});

describe("hasArrivalCounts", () => {
  it("needs more than one seat and a count on every type", () => {
    expect(hasArrivalCounts(row([vip(2, 0)]))).toBe(true);
    expect(hasArrivalCounts(row([vip(1, 0)]))).toBe(false);
    expect(hasArrivalCounts(row([vip(2, 0), standard(1)]))).toBe(false);
    expect(hasArrivalCounts(row())).toBe(false);
  });
});

describe("showsArrivals (rule 8)", () => {
  it("is always on for the host and co-hosts", () => {
    expect(showsArrivals(row([vip(2, 1)]), true, false)).toBe(true);
  });

  it("waits for the event to start for the participant themselves", () => {
    expect(showsArrivals(row([vip(2, 1)]), false, false)).toBe(false);
    expect(showsArrivals(row([vip(2, 1)]), false, true)).toBe(true);
  });

  it("is off when the backend sent no counts", () => {
    expect(showsArrivals(row([vip(2)]), true, true)).toBe(false);
  });
});

describe("the labels (rules 7, 9, 32)", () => {
  it("writes the subtitle with the guests", () => {
    expect(ticketsSubtitle(row([vip(1, 0)]))).toBe("1 ticket");
    expect(ticketsSubtitle(row([vip(2, 0)]))).toBe("2 tickets · 1 guest");
    expect(ticketsSubtitle(row([vip(1, 0), standard(2, 0)]))).toBe("3 tickets · 2 guests");
    expect(ticketsSubtitle(row())).toBe("0 tickets");
  });

  it("writes the guests pill", () => {
    expect(guestsLabel(0)).toBeNull();
    expect(guestsLabel(1)).toBe("+1 guest");
    expect(guestsLabel(4)).toBe("+4 guests");
  });

  it("writes a ticket pill with or without its arrivals", () => {
    expect(ticketPillLabel(vip(2, 1), true)).toBe("1/2 VIP");
    expect(ticketPillLabel(vip(2), true)).toBe("0/2 VIP");
    expect(ticketPillLabel(vip(2, 1), false)).toBe("2 × VIP");
  });
});

describe("moveBuyer (rule 22)", () => {
  it("counts the buyer on the first type with room when they arrive", () => {
    const moved = moveBuyer(row([vip(1, 1), standard(2, 0)]), "ARRIVED");
    expect(moved.tickets?.map((t) => t.arrivedQuantity)).toEqual([1, 1]);
    expect(moved.locationStatus).toBe("ARRIVED");
  });

  it("takes one off the first type with someone counted when they leave Arrived", () => {
    const person = row([vip(2, 1), standard(2, 2)], { locationStatus: "ARRIVED" });
    const moved = moveBuyer(person, "NOT_SHOWN");
    expect(moved.tickets?.map((t) => t.arrivedQuantity)).toEqual([0, 2]);
    expect(moved.locationStatus).toBe("NOT_SHOWN");
  });

  it("changes no count when the arrival stays Arrived or stays away from it", () => {
    const arrived = row([vip(2, 1)], { locationStatus: "ARRIVED" });
    expect(moveBuyer(arrived, "ARRIVED").tickets?.[0]?.arrivedQuantity).toBe(1);
    const notShown = row([vip(2, 1)], { locationStatus: "NOT_SHOWN" });
    expect(moveBuyer(notShown, "NONE").tickets?.[0]?.arrivedQuantity).toBe(1);
  });

  it("changes no count when every type is already full", () => {
    const full = row([vip(2, 2)]);
    expect(moveBuyer(full, "ARRIVED").tickets?.[0]?.arrivedQuantity).toBe(2);
  });

  it("never touches a type the backend sent no count for", () => {
    const moved = moveBuyer(row([vip(2)]), "ARRIVED");
    expect(moved.tickets?.[0]).not.toHaveProperty("arrivedQuantity");
    expect(moved.locationStatus).toBe("ARRIVED");
  });

  it("still sets the arrival on a row with no tickets at all", () => {
    expect(moveBuyer(row(), "ARRIVED").locationStatus).toBe("ARRIVED");
  });
});

describe("the stepper's bounds (rule 35)", () => {
  it("stops at zero and at the quantity", () => {
    expect(stepperBounds(row([vip(2, 0)]), vip(2, 0))).toEqual({ canRemove: false, canAdd: true });
    expect(stepperBounds(row([vip(2, 2)]), vip(2, 2))).toEqual({ canRemove: true, canAdd: false });
  });

  it("keeps someone counted while the buyer is marked Arrived", () => {
    const person = row([vip(2, 1)], { locationStatus: "ARRIVED" });
    expect(stepperBounds(person, vip(2, 1)).canRemove).toBe(false);
  });

  it("lets the last one go once the buyer is not Arrived", () => {
    expect(stepperBounds(row([vip(2, 1)]), vip(2, 1)).canRemove).toBe(true);
  });

  it("lets a second one go while the buyer is Arrived", () => {
    const person = row([vip(3, 2)], { locationStatus: "ARRIVED" });
    expect(stepperBounds(person, vip(3, 2)).canRemove).toBe(true);
  });
});

describe("setArrived", () => {
  it("sets one type's count and leaves the rest", () => {
    const next = setArrived(row([vip(2, 0), standard(2, 1)]), 1, 2);
    expect(next.tickets?.map((t) => t.arrivedQuantity)).toEqual([0, 2]);
  });
});

describe("isEdited", () => {
  const original = row([vip(2, 1)]);
  it("sees an arrival change", () => {
    expect(isEdited(moveBuyer(original, "NOT_SHOWN"), original)).toBe(true);
  });
  it("sees a count change", () => {
    expect(isEdited(setArrived(original, 0, 2), original)).toBe(true);
  });
  it("sees no change in an untouched draft", () => {
    expect(isEdited(row([vip(2, 1)]), original)).toBe(false);
  });
});

describe("checkInTarget (rule 36)", () => {
  it("sends the host's edits once anything differs", () => {
    const original = row([vip(2, 0)]);
    const draft = setArrived(original, 0, 1);
    expect(checkInTarget(draft, original)).toEqual(draft);
  });

  it("checks everyone in, and the buyer with them, before any edit", () => {
    const original = row([vip(2, 0), standard(1, 0)]);
    const target = checkInTarget(original, original);
    expect(target?.tickets?.map((t) => t.arrivedQuantity)).toEqual([2, 1]);
    expect(target?.locationStatus).toBe("ARRIVED");
  });

  it("leaves a buyer already marked Not Shown where they are", () => {
    const original = row([vip(2, 0)], { locationStatus: "NOT_SHOWN" });
    expect(checkInTarget(original, original)?.locationStatus).toBe("NOT_SHOWN");
  });

  it("leaves a buyer already marked Arrived where they are", () => {
    const original = row([vip(2, 1)], { locationStatus: "ARRIVED" });
    expect(checkInTarget(original, original)?.locationStatus).toBe("ARRIVED");
  });

  it("never marks a co-host's row (rule 34)", () => {
    const original = row([vip(2, 0)], { type: "CO_HOST" });
    expect(checkInTarget(original, original)?.locationStatus).toBe("NONE");
  });

  it("sends nothing once every seat is counted", () => {
    const original = row([vip(2, 2)], { locationStatus: "ARRIVED" });
    expect(checkInTarget(original, original)).toBeNull();
  });
});

describe("checkInBody (rule 37)", () => {
  it("sends every type's absolute count and leaves out an unchanged arrival", () => {
    const original = row([vip(2, 1), standard(1, 0)]);
    const target = setArrived(original, 1, 1);
    expect(checkInBody(target, original)).toEqual({
      tickets: [
        { ticketId: "t1", arrivedQuantity: 1 },
        { ticketId: "t2", arrivedQuantity: 1 },
      ],
    });
  });

  it("sends the arrival once it changed", () => {
    const original = row([vip(2, 0)]);
    const target = moveBuyer(original, "ARRIVED");
    expect(checkInBody(target, original)).toEqual({
      locationStatus: "ARRIVED",
      tickets: [{ ticketId: "t1", arrivedQuantity: 1 }],
    });
  });

  it("sends zero for a type the backend tracks no count for, rather than dropping it", () => {
    const original = row([vip(2)]);
    expect(checkInBody(original, original).tickets).toEqual([{ ticketId: "t1", arrivedQuantity: 0 }]);
  });
});

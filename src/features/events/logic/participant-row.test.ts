// SPEC rules 6-9: who may see whose tickets, and what a hidden row carries instead.
// There is no iOS test for `canSeeTickets` (UnitTests/ has none for UsersListView), so these cases
// come from `UsersListView.swift:768-838` as the spec states them.
import { describe, expect, it } from "vitest";
import type { EventJoinRequest, ExtendedMiniUser, MiniEventTicket, MiniUser } from "~/lib/api/types";
import {
  canSeeTickets,
  isEventStaff,
  toJoinRequestRow,
  toParticipantRow,
  toPersonRow,
  ticketCount,
  type RowViewer,
} from "./participant-row";

const miniUser = (id: string, over: Partial<MiniUser> = {}): MiniUser => ({
  id,
  firstName: "Ada",
  lastName: "Lovelace",
  profilePhotos: ["https://photos/ada.jpg"],
  occupation: "Developer",
  location: { name: "", address: "", city: "London", state: "", country: "UK", latitude: 0, longitude: 0 },
  birthDate: "1990-01-01",
  userRole: "NORMAL",
  ...over,
});

const ticket = (over: Partial<MiniEventTicket> = {}): MiniEventTicket => ({
  id: "t1",
  name: "VIP",
  price: 20,
  quantity: 1,
  ...over,
});

const entry = (over: Partial<ExtendedMiniUser> = {}): ExtendedMiniUser => ({
  user: miniUser("u1"),
  type: "NORMAL",
  locationStatus: "NONE",
  ...over,
});

const host: RowViewer = { id: "owner", role: "HOST" };
const coHost: RowViewer = { id: "co", role: "CO_HOST" };
const guest: RowViewer = { id: "someone", role: "NORMAL" };

describe("isEventStaff", () => {
  it("is the host and the co-hosts, nobody else", () => {
    expect(isEventStaff(host)).toBe(true);
    expect(isEventStaff(coHost)).toBe(true);
    expect(isEventStaff(guest)).toBe(false);
  });
});

describe("canSeeTickets (rule 6)", () => {
  it("lets the host and co-hosts see anyone's", () => {
    expect(canSeeTickets(host, "u1")).toBe(true);
    expect(canSeeTickets(coHost, "u1")).toBe(true);
  });

  it("lets a participant see their own and nobody else's", () => {
    expect(canSeeTickets({ id: "u1", role: "NORMAL" }, "u1")).toBe(true);
    expect(canSeeTickets(guest, "u1")).toBe(false);
  });
});

describe("ticketCount", () => {
  it("counts every seat, the buyer's included", () => {
    expect(ticketCount([{ quantity: 2 }, { quantity: 3 }])).toBe(5);
    expect(ticketCount([])).toBe(0);
  });
});

describe("toPersonRow", () => {
  it("keeps only the name, photo and user role", () => {
    expect(toPersonRow(miniUser("u1", { userRole: "AMBASSADOR" }))).toEqual({
      id: "u1",
      firstName: "Ada",
      lastName: "Lovelace",
      photo: "https://photos/ada.jpg",
      userRole: "AMBASSADOR",
    });
  });

  it("leaves the photo out when the person has none", () => {
    expect(toPersonRow(miniUser("u1", { profilePhotos: [] })).photo).toBeUndefined();
  });
});

describe("toParticipantRow", () => {
  it("gives a host every ticket type, with its arrived count", () => {
    const row = toParticipantRow(
      entry({ tickets: [ticket({ quantity: 2, arrivedQuantity: 1 }), ticket({ id: "t2", name: "Standard", quantity: 1, arrivedQuantity: 0 })] }),
      host,
    );
    expect(row.tickets).toEqual([
      { id: "t1", name: "VIP", quantity: 2, arrivedQuantity: 1 },
      { id: "t2", name: "Standard", quantity: 1, arrivedQuantity: 0 },
    ]);
    expect(row.guests).toBe(0);
  });

  it("never sends another participant's tickets, only the guest count (rule 7)", () => {
    const row = toParticipantRow(entry({ tickets: [ticket({ quantity: 3 })] }), guest);
    expect(row.tickets).toBeUndefined();
    expect(row.guests).toBe(2);
  });

  it("gives a participant their own tickets", () => {
    const row = toParticipantRow(entry({ tickets: [ticket({ quantity: 3 })] }), { id: "u1", role: "NORMAL" });
    expect(row.tickets).toHaveLength(1);
    expect(row.guests).toBe(0);
  });

  it("counts no guests for someone who came alone, or with no tickets at all", () => {
    expect(toParticipantRow(entry({ tickets: [ticket({ quantity: 1 })] }), guest).guests).toBe(0);
    expect(toParticipantRow(entry(), guest).guests).toBe(0);
  });

  it("leaves tickets out entirely when the list is empty, rather than sending []", () => {
    expect(toParticipantRow(entry({ tickets: [] }), host).tickets).toBeUndefined();
  });

  it("drops the price from every ticket it does send", () => {
    const row = toParticipantRow(entry({ tickets: [ticket({ price: 99 })] }), host);
    expect(row.tickets?.[0]).not.toHaveProperty("price");
  });

  it("passes the arrived count through only when the backend sent one (rule 8)", () => {
    const withCount = toParticipantRow(entry({ tickets: [ticket({ arrivedQuantity: 0 })] }), host);
    expect(withCount.tickets?.[0]?.arrivedQuantity).toBe(0);
    const without = toParticipantRow(entry({ tickets: [ticket()] }), host);
    expect(without.tickets?.[0]).not.toHaveProperty("arrivedQuantity");
  });

  it("keeps the row's own type and arrival", () => {
    const row = toParticipantRow(entry({ type: "CO_HOST", locationStatus: "ARRIVED" }), guest);
    expect(row.type).toBe("CO_HOST");
    expect(row.locationStatus).toBe("ARRIVED");
  });
});

describe("toJoinRequestRow", () => {
  const request = (over: Partial<EventJoinRequest> = {}): EventJoinRequest => ({
    miniUser: miniUser("u1"),
    tickets: [],
    ...over,
  });

  it("keeps the expiry and the tickets", () => {
    const row = toJoinRequestRow(request({ expiration: 1_700_000_000, tickets: [ticket({ quantity: 2 })] }));
    expect(row.expiration).toBe(1_700_000_000);
    expect(row.tickets).toEqual([{ id: "t1", name: "VIP", quantity: 2 }]);
  });

  it("leaves the expiry out when the request has none", () => {
    expect(toJoinRequestRow(request())).not.toHaveProperty("expiration");
  });

  // A null, not an absent field: see `lib/dto/given`. It would read as "0 days left".
  it("leaves the expiry out when the backend sends null for it", () => {
    const withNull = { ...request(), expiration: null } as unknown as Parameters<typeof toJoinRequestRow>[0];
    expect(toJoinRequestRow(withNull)).not.toHaveProperty("expiration");
  });
});

import { describe, expect, it } from "vitest";
import { readClubGate } from "./member-gate";
import { mayActOnMember, tierAssignmentRefusal } from "../logic/people";
import type { TogedaApi } from "~/lib/api";
import type { Club, ClubTier } from "~/lib/api/types";

/**
 * Only the fields the gate reads. Spelling out the whole `ClubDto` would hide which four decide the
 * answer: the owner, the viewer's role, whether the club has tiers, and the tiers themselves.
 */
function club(over: Partial<Club> = {}): Club {
  return {
    id: "CL1",
    owner: { id: "owner-1" },
    currentUserRole: "MEMBER",
    currentUserStatus: "PARTICIPATING",
    hasTiers: true,
    tiers: [tier("free-1", 0), tier("paid-1", 9.99)],
    ...over,
  } as unknown as Club;
}

const tier = (id: string, monthlyPrice: number): ClubTier =>
  ({ id, name: id, monthlyPrice, sortOrder: 0 }) as unknown as ClubTier;

const apiFor = (c: Club): TogedaApi => ({ clubs: { getClubById: async () => c } }) as unknown as TogedaApi;

describe("readClubGate", () => {
  it("reads the owner as owner and admin", async () => {
    const gate = await readClubGate(apiFor(club({ currentUserRole: "ADMIN" })), "CL1", "owner-1");
    expect(gate).toMatchObject({ isOwner: true, isAdmin: true, ownerId: "owner-1", hasTiers: true });
  });

  // The case that matters most, and the club mirror of the event gate's co-host case: an admin who
  // is not the owner may remove people but may not touch roles or tiers.
  it("reads a promoted admin as an admin who is not the owner", async () => {
    const gate = await readClubGate(apiFor(club({ currentUserRole: "ADMIN" })), "CL1", "admin-2");
    expect(gate.isAdmin).toBe(true);
    expect(gate.isOwner).toBe(false);
    expect(mayActOnMember(gate, "member-9", "owner")).toBe(false);
    expect(mayActOnMember(gate, "member-9", "admin")).toBe(true);
    expect(tierAssignmentRefusal(gate, "free-1")).toBe("notOwner");
  });

  it("reads an ordinary member as neither", async () => {
    const gate = await readClubGate(apiFor(club()), "CL1", "member-9");
    expect(gate.isAdmin).toBe(false);
    expect(gate.isOwner).toBe(false);
  });

  // The spec marks `currentUserRole` optional, and a stranger's read leaves it out.
  it("reads a club with no role for this viewer as neither", async () => {
    const gate = await readClubGate(apiFor(club({ currentUserRole: undefined })), "CL1", "stranger");
    expect(gate.isAdmin).toBe(false);
    expect(gate.isOwner).toBe(false);
  });

  // `hasTiers` and `tiers` are both optional; the No-Tier tab and the tier gate read them.
  it("reads a club with no tiers as having none", async () => {
    const gate = await readClubGate(apiFor(club({ hasTiers: undefined, tiers: undefined })), "CL1", "owner-1");
    expect(gate.hasTiers).toBe(false);
    expect(gate.tiers).toEqual([]);
  });
});

describe("the owner is never a target", () => {
  it("refuses removing the owner, even to the owner themselves", async () => {
    const gate = await readClubGate(apiFor(club({ currentUserRole: "ADMIN" })), "CL1", "owner-1");
    expect(mayActOnMember(gate, "owner-1", "admin")).toBe(false);
    expect(mayActOnMember(gate, "owner-1", "owner")).toBe(false);
  });

  it("refuses demoting the owner to another admin", async () => {
    const gate = await readClubGate(apiFor(club({ currentUserRole: "ADMIN" })), "CL1", "admin-2");
    expect(mayActOnMember(gate, "owner-1", "owner")).toBe(false);
  });
});

describe("tierAssignmentRefusal", () => {
  it("lets the owner assign a free tier of this club", async () => {
    const gate = await readClubGate(apiFor(club({ currentUserRole: "ADMIN" })), "CL1", "owner-1");
    expect(tierAssignmentRefusal(gate, "free-1")).toBeNull();
  });

  // Rule 16 where it cannot be clicked around: iOS only dims the paid rows.
  it("refuses a paid tier, to the owner included", async () => {
    const gate = await readClubGate(apiFor(club({ currentUserRole: "ADMIN" })), "CL1", "owner-1");
    expect(tierAssignmentRefusal(gate, "paid-1")).toBe("paidTier");
  });

  it("refuses a tier that is not this club's", async () => {
    const gate = await readClubGate(apiFor(club({ currentUserRole: "ADMIN" })), "CL1", "owner-1");
    expect(tierAssignmentRefusal(gate, "some-other-club-tier")).toBe("unknownTier");
  });

  it("refuses an admin who is not the owner before it even looks at the tier", async () => {
    const gate = await readClubGate(apiFor(club({ currentUserRole: "ADMIN" })), "CL1", "admin-2");
    expect(tierAssignmentRefusal(gate, "free-1")).toBe("notOwner");
  });
});

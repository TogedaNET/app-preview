import { describe, expect, it } from "vitest";
import {
  assignableTiers,
  canSaveTier,
  clubGateFrom,
  isClubAdmin,
  type MemberActionContext,
  mayActOnMember,
  memberActions,
  memberTabs,
  memberTier,
  onPaidTier,
  removeBusyLabel,
  removeMessage,
  sortedTiers,
  tierAssignmentRefusal,
  tierSheetState,
  toClubMemberRow,
  toClubRequestRow,
} from "./people";
import type { Club, ClubJoinRequest, ClubTier, ExtendedMiniUserForClub, MiniUser } from "~/lib/api/types";
import type { ClubMemberRow } from "~/lib/app-api/types/clubs";

const tier = (id: string, monthlyPrice: number, sortOrder = 0, colour?: string): ClubTier =>
  ({ id, name: `Tier ${id}`, monthlyPrice, sortOrder, colour }) as unknown as ClubTier;

const FREE = tier("free", 0, 1);
const PAID = tier("paid", 12.5, 2);

const row = (over: Partial<ClubMemberRow> = {}): ClubMemberRow => ({
  id: "member-1",
  firstName: "Ada",
  lastName: "Byron",
  userRole: "NORMAL",
  type: "MEMBER",
  ...over,
});

const context = (over: Partial<MemberActionContext> = {}): MemberActionContext => ({
  viewerId: "owner-1",
  isAdmin: true,
  isOwner: true,
  isParticipating: true,
  hasTiers: true,
  ...over,
});

describe("isClubAdmin", () => {
  it("is true only for ADMIN", () => {
    expect(isClubAdmin("ADMIN")).toBe(true);
    expect(isClubAdmin("MEMBER")).toBe(false);
    expect(isClubAdmin("NORMAL")).toBe(false);
    expect(isClubAdmin(undefined)).toBe(false);
    expect(isClubAdmin(null)).toBe(false);
  });
});

describe("clubGateFrom", () => {
  const club = (over: Partial<Club> = {}): Club =>
    ({
      id: "CL1",
      owner: { id: "owner-1" },
      currentUserRole: "ADMIN",
      hasTiers: true,
      tiers: [FREE, PAID],
      ...over,
    }) as unknown as Club;

  it("compares the owner against the viewer's username", () => {
    expect(clubGateFrom(club(), "owner-1").isOwner).toBe(true);
    expect(clubGateFrom(club(), "admin-2").isOwner).toBe(false);
  });

  it("defaults the optional fields", () => {
    const gate = clubGateFrom(club({ currentUserRole: undefined, hasTiers: undefined, tiers: undefined }), "x");
    expect(gate).toEqual({ isAdmin: false, isOwner: false, ownerId: "owner-1", hasTiers: false, tiers: [] });
  });
});

describe("mayActOnMember", () => {
  const gate = (over: Partial<ReturnType<typeof clubGateFrom>> = {}) => ({
    isAdmin: true,
    isOwner: false,
    ownerId: "owner-1",
    hasTiers: true,
    tiers: [FREE, PAID],
    ...over,
  });

  it("lets an admin remove an ordinary member", () => {
    expect(mayActOnMember(gate(), "member-1", "admin")).toBe(true);
  });

  it("refuses an admin an owner-only action", () => {
    expect(mayActOnMember(gate(), "member-1", "owner")).toBe(false);
  });

  it("lets the owner do both", () => {
    expect(mayActOnMember(gate({ isOwner: true }), "member-1", "owner")).toBe(true);
    expect(mayActOnMember(gate({ isOwner: true }), "member-1", "admin")).toBe(true);
  });

  it("refuses a plain member both", () => {
    expect(mayActOnMember(gate({ isAdmin: false }), "member-1", "admin")).toBe(false);
    expect(mayActOnMember(gate({ isAdmin: false }), "member-1", "owner")).toBe(false);
  });

  it("never targets the owner", () => {
    expect(mayActOnMember(gate({ isOwner: true }), "owner-1", "owner")).toBe(false);
    expect(mayActOnMember(gate(), "owner-1", "admin")).toBe(false);
  });
});

describe("tierAssignmentRefusal", () => {
  const gate = { isAdmin: true, isOwner: true, ownerId: "owner-1", hasTiers: true, tiers: [FREE, PAID] };

  it("allows a free tier of this club, to the owner", () => {
    expect(tierAssignmentRefusal(gate, "free")).toBeNull();
  });

  it("names each refusal", () => {
    expect(tierAssignmentRefusal(gate, "paid")).toBe("paidTier");
    expect(tierAssignmentRefusal(gate, "nope")).toBe("unknownTier");
    expect(tierAssignmentRefusal({ ...gate, isOwner: false }, "free")).toBe("notOwner");
  });

  it("refuses everything in a club with no tiers", () => {
    expect(tierAssignmentRefusal({ ...gate, tiers: [], hasTiers: false }, "free")).toBe("unknownTier");
  });
});

describe("memberTabs (rule 2)", () => {
  it("gives an admin of a tiered club all three", () => {
    expect(memberTabs({ hasTiers: true, isAdmin: true })).toEqual(["all", "mutual", "no-tier"]);
  });

  it("drops No-Tier for a member of a tiered club", () => {
    expect(memberTabs({ hasTiers: true, isAdmin: false })).toEqual(["all", "mutual"]);
  });

  it("drops No-Tier for an admin of a club without tiers", () => {
    expect(memberTabs({ hasTiers: false, isAdmin: true })).toEqual(["all", "mutual"]);
  });
});

describe("memberActions (rules 5-9)", () => {
  it("gives the owner the role, tier and remove rows for a member", () => {
    expect(memberActions(row(), context())).toEqual(["makeAdmin", "changeTier", "remove"]);
  });

  it("offers only the demotion on another admin, never Remove", () => {
    expect(memberActions(row({ type: "ADMIN" }), context())).toEqual(["removeAdmin"]);
  });

  it("drops Change Tier in a club without tiers", () => {
    expect(memberActions(row(), context({ hasTiers: false }))).toEqual(["makeAdmin", "remove"]);
  });

  // Rule 9: an admin who is not the owner gets Remove alone.
  it("gives a promoted admin Remove alone", () => {
    const promoted = context({ isOwner: false, viewerId: "admin-2" });
    expect(memberActions(row(), promoted)).toEqual(["remove"]);
    expect(memberActions(row({ type: "ADMIN" }), promoted)).toEqual([]);
  });

  it("gives an ordinary member nothing", () => {
    expect(memberActions(row(), context({ isAdmin: false, isOwner: false, viewerId: "member-2" }))).toEqual([]);
  });

  it("gives nothing on the viewer's own row", () => {
    expect(memberActions(row({ id: "owner-1" }), context())).toEqual([]);
  });

  // Rule: the menu is gated on `currentUserStatus === "PARTICIPATING"` (`:296`), so an admin who has
  // left the club keeps the role on the DTO but can do nothing.
  it("gives nothing when the viewer is not participating", () => {
    expect(memberActions(row(), context({ isParticipating: false }))).toEqual([]);
  });
});

describe("tiers on a row (rules 11-12)", () => {
  it("finds the member's tier", () => {
    expect(memberTier(row({ tierId: "paid" }), [FREE, PAID])).toBe(PAID);
  });

  it("has none for a member with no subscription", () => {
    expect(memberTier(row(), [FREE, PAID])).toBeNull();
    expect(onPaidTier(row(), [FREE, PAID])).toBe(false);
  });

  it("has none for a tier the club no longer lists", () => {
    expect(memberTier(row({ tierId: "deleted" }), [FREE, PAID])).toBeNull();
    expect(onPaidTier(row({ tierId: "deleted" }), [FREE, PAID])).toBe(false);
  });

  it("calls only a priced tier paid", () => {
    expect(onPaidTier(row({ tierId: "paid" }), [FREE, PAID])).toBe(true);
    expect(onPaidTier(row({ tierId: "free" }), [FREE, PAID])).toBe(false);
  });

  it("says the refund sentence only for a paid tier", () => {
    expect(removeMessage(true)).toBe(
      "Their last payment will be refunded automatically. Banned people can't join again until an admin unbans them.",
    );
    expect(removeMessage(false)).toBe("Banned people can't join again until an admin unbans them.");
  });

  it("labels the busy row", () => {
    expect(removeBusyLabel(true)).toBe("Refunding…");
    expect(removeBusyLabel(false)).toBe("Removing…");
  });
});

describe("the Change Tier sheet (rules 15-19)", () => {
  const SECOND_FREE = tier("free-2", 0, 0);

  it("sorts the tiers by sortOrder", () => {
    expect(sortedTiers([PAID, FREE, SECOND_FREE]).map((t) => t.id)).toEqual(["free-2", "free", "paid"]);
  });

  it("keeps only the free ones as assignable", () => {
    expect(assignableTiers([FREE, PAID, SECOND_FREE]).map((t) => t.id)).toEqual(["free", "free-2"]);
  });

  it("is pickable for a member on a free tier, with the free-only note", () => {
    const state = tierSheetState(row({ tierId: "free" }), [FREE, PAID]);
    expect(state.readOnly).toBe(false);
    expect(state.heading).toBe("Pick a new tier for");
    expect(state.note).toBe("Owners can only assign free tiers.");
    expect(state.lock).toBeNull();
  });

  it("is read-only for a member on a paid tier", () => {
    const state = tierSheetState(row({ tierId: "paid" }), [FREE, PAID]);
    expect(state.readOnly).toBe(true);
    expect(state.heading).toBe("Current tier");
    expect(state.lock).toBe("This member has a paid subscription. Only the member can change their tier.");
    expect(state.note).toBeNull();
  });

  it("drops the free-only note in a club whose tiers are all free", () => {
    expect(tierSheetState(row(), [FREE, SECOND_FREE]).note).toBeNull();
  });

  it("enables Save only for a different, free tier", () => {
    const state = tierSheetState(row({ tierId: "free" }), [FREE, PAID, SECOND_FREE]);
    expect(canSaveTier("free-2", state, "free")).toBe(true);
    expect(canSaveTier("free", state, "free")).toBe(false);
    expect(canSaveTier("paid", state, "free")).toBe(false);
    expect(canSaveTier(null, state, "free")).toBe(false);
  });

  it("never enables Save in the read-only state", () => {
    const state = tierSheetState(row({ tierId: "paid" }), [FREE, PAID]);
    expect(canSaveTier("free", state, "paid")).toBe(false);
  });

  it("lets a member with no tier be given one", () => {
    const state = tierSheetState(row(), [FREE, PAID]);
    expect(state.readOnly).toBe(false);
    expect(canSaveTier("free", state, undefined)).toBe(true);
  });
});

describe("what leaves the server (SPEC § 5)", () => {
  const user = (over: Partial<MiniUser> = {}): MiniUser =>
    ({
      id: "member-1",
      firstName: "Ada",
      lastName: "Byron",
      profilePhotos: ["https://togeda-profile-photos.s3.eu-central-1.amazonaws.com/a.jpg"],
      userRole: "AMBASSADOR",
      occupation: "Mathematician",
      birthDate: "1815-12-10",
      location: { name: "London, UK", latitude: 51.5072, longitude: -0.1276 },
      ...over,
    }) as unknown as MiniUser;

  it("cuts a member down to the five person fields, their type and their tier's name", () => {
    const entry = {
      user: user(),
      type: "MEMBER",
      subscription: {
        id: "sub_1",
        tierId: "paid",
        tierName: "Gold",
        status: "ACTIVE",
        creditBalance: 42.5,
        creditCurrency: "EUR",
        currentPeriodEnd: "2027-01-01T00:00:00Z",
        pendingTierId: "free",
        priceChangeStatus: "PRICE_CHANGE_ONGOING",
      },
    } as unknown as ExtendedMiniUserForClub;

    expect(toClubMemberRow(entry)).toEqual({
      id: "member-1",
      firstName: "Ada",
      lastName: "Byron",
      photo: "https://togeda-profile-photos.s3.eu-central-1.amazonaws.com/a.jpg",
      userRole: "AMBASSADOR",
      type: "MEMBER",
      tierId: "paid",
      tierName: "Gold",
    });
  });

  it("leaves the subscription fields out entirely for a member without one", () => {
    const entry = { user: user(), type: "ADMIN" } as unknown as ExtendedMiniUserForClub;
    const result = toClubMemberRow(entry);
    expect(result).toEqual({
      id: "member-1",
      firstName: "Ada",
      lastName: "Byron",
      photo: "https://togeda-profile-photos.s3.eu-central-1.amazonaws.com/a.jpg",
      userRole: "AMBASSADOR",
      type: "ADMIN",
    });
    expect("tierId" in result).toBe(false);
  });

  it("carries no home coordinates, birth date or occupation", () => {
    const entry = { user: user(), type: "MEMBER" } as unknown as ExtendedMiniUserForClub;
    const json = JSON.stringify(toClubMemberRow(entry));
    for (const leak of ["latitude", "longitude", "birthDate", "occupation", "London"]) {
      expect(json).not.toContain(leak);
    }
  });

  it("cuts a join request down to the person, the expiry and the tier's name and colour", () => {
    const request = {
      expiration: 1_767_225_600,
      tier: { id: "free", name: "Supporter", colour: "#D4AF37", monthlyPrice: 0, subscriberCount: 91 },
    } as unknown as ClubJoinRequest;

    expect(toClubRequestRow(user({ userRole: "NORMAL" }), request)).toEqual({
      id: "member-1",
      firstName: "Ada",
      lastName: "Byron",
      photo: "https://togeda-profile-photos.s3.eu-central-1.amazonaws.com/a.jpg",
      userRole: "NORMAL",
      expiration: 1_767_225_600,
      tier: { id: "free", name: "Supporter", colour: "#D4AF37" },
    });
  });

  it("leaves the expiry and the tier out when the backend sends neither", () => {
    const result = toClubRequestRow(user(), {} as unknown as ClubJoinRequest);
    expect("expiration" in result).toBe(false);
    expect("tier" in result).toBe(false);
  });

  // A null, not an absent field: this backend fills an optional field with one, and a null through
  // here reads as "0 days left" — a request that looks like it expires today.
  it("leaves the expiry out when the backend sends null for it", () => {
    const request = { expiration: null } as unknown as ClubJoinRequest;
    expect("expiration" in toClubRequestRow(user(), request)).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import type { GateClub } from "./gate";
import { membershipSteps, needsApproval, needsTier } from "./gate";

const club = (over: Partial<GateClub> = {}): GateClub => ({
  currentUserStatus: "NOT_PARTICIPATING",
  currentUserRole: "NORMAL",
  askToJoin: false,
  subscriptionTierId: null,
  ...over,
});
const required = ["gold"];

describe("ClubGate", () => {
  it("does nothing for an event without required tiers", () => {
    expect(membershipSteps([], club())).toEqual([]);
  });
  it("lets club admins skip both steps", () => {
    expect(membershipSteps(required, club({ currentUserRole: "ADMIN", askToJoin: true }))).toEqual([]);
  });
  it("asks an approval club first, then a tier", () => {
    expect(needsApproval(required, club({ askToJoin: true }))).toBe(true);
    expect(membershipSteps(required, club({ askToJoin: true }))).toEqual(["clubRequest", "tiers", "review"]);
  });
  it("needs a tier for a non-member, a member without one, or one on another tier", () => {
    expect(needsTier(required, club())).toBe(true);
    expect(needsTier(required, club({ currentUserStatus: "PARTICIPATING" }))).toBe(true);
    expect(needsTier(required, club({ currentUserStatus: "PARTICIPATING", subscriptionTierId: "silver" }))).toBe(true);
    expect(membershipSteps(required, club({ currentUserStatus: "PARTICIPATING", subscriptionTierId: "silver" }))).toEqual([
      "tiers",
      "review",
    ]);
  });
  it("is ready for a member on an allowed tier", () => {
    expect(needsTier(required, club({ currentUserStatus: "PARTICIPATING", subscriptionTierId: "gold" }))).toBe(false);
    expect(membershipSteps(required, club({ currentUserStatus: "PARTICIPATING", askToJoin: true, subscriptionTierId: "gold" }))).toEqual(
      [],
    );
  });
});

import { describe, expect, it } from "vitest";
import type { ClubStatusResponse } from "~/lib/app-api/types/clubs";
import { CLUB_REMOVED_MESSAGE } from "./entry";
import { asSheetPage, COMPACT, gateFacts, membershipLoadState, pageFor, viewerFromStatus } from "./sheet-model";

const status: ClubStatusResponse = {
  currentUserStatus: "PARTICIPATING",
  currentUserRole: "MEMBER",
  hasTiers: true,
  askToJoin: false,
  bannedForCurrentUser: false,
  subscriptionTierId: "gold",
  subscriptionTierName: "Gold",
  subscriptionStatus: "ACTIVE",
  isOwner: false,
  membersCount: 42,
};

describe("pageFor (a planned step → the page that shows it)", () => {
  it("shows a review step on the tiers page and a removal with iOS's message", () => {
    expect(pageFor("review")).toEqual({ kind: "tiers" });
    expect(pageFor("removed")).toEqual({ kind: "removed", message: CLUB_REMOVED_MESSAGE });
  });
  it("maps every other step to the page of the same name", () => {
    for (const step of ["request", "join", "tiers", "leave", "cancelRequest", "owner", "resultJoined", "resultRequested"] as const) {
      expect(pageFor(step)).toEqual({ kind: step });
    }
  });
});

describe("asSheetPage (a page → the step it counts as in the progress bar)", () => {
  it("counts the join pages and nothing else", () => {
    expect(asSheetPage({ kind: "review", tierId: "gold" })).toBe("review");
    expect(asSheetPage({ kind: "resultJoined" })).toBe("resultJoined");
    expect(asSheetPage({ kind: "manager" })).toBeNull();
    expect(asSheetPage({ kind: "removed", message: "x" })).toBeNull();
  });
});

describe("the viewer", () => {
  it("reads the club status the page already has", () => {
    const viewer = viewerFromStatus(status);
    expect(viewer).toMatchObject({ currentUserStatus: "PARTICIPATING", currentUserRole: "MEMBER", subscriptionTierId: "gold", membersCount: 42 });
    expect(gateFacts(viewer)).toEqual({ currentUserStatus: "PARTICIPATING", currentUserRole: "MEMBER", askToJoin: false, subscriptionTierId: "gold" });
  });
  it("keeps one-page sheets compact and the tier steps full height", () => {
    expect(COMPACT.has("join")).toBe(true);
    expect(COMPACT.has("tiers")).toBe(false);
    expect(COMPACT.has("manager")).toBe(false);
  });
});

describe("membershipLoadState", () => {
  const tier = { id: "gold" } as never;
  const loaded = { tiers: [tier], subscription: null, pendingPriceChange: null, tiersLoadFailed: false };
  const noTiers = { tiers: [], subscription: null, pendingPriceChange: null, tiersLoadFailed: true };
  const read = (over: Partial<Parameters<typeof membershipLoadState>[0]>) =>
    membershipLoadState({ signedIn: true, data: null, fetching: false, failed: false, ...over });

  it("is loaded for a signed-out visitor (the public tiers)", () => {
    expect(read({ signedIn: false })).toBe("loaded");
  });
  it("is loading until the first answer, and failed when it fails", () => {
    expect(read({})).toBe("loading");
    expect(read({ fetching: true })).toBe("loading");
    expect(read({ failed: true })).toBe("failed");
  });
  it("keeps the tiers it has while a later read runs or fails", () => {
    expect(read({ data: loaded })).toBe("loaded");
    expect(read({ data: loaded, fetching: true })).toBe("loaded");
    expect(read({ data: loaded, failed: true })).toBe("loaded");
  });
  it("offers Try again when the tiers didn't load, and loads while it's tried", () => {
    expect(read({ data: noTiers })).toBe("failed");
    expect(read({ data: noTiers, fetching: true })).toBe("loading");
  });
});

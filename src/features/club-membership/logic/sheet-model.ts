// The membership sheet's pages and the viewer it decides with, and the pure mappings between them
// (iOS ClubJoinModel). No React: safe in tests.
import type { loadStripe } from "@stripe/stripe-js";
import type { ClubMemberRole, StripePaymentSheet } from "~/lib/api/types";
import type { ClubMembershipResponse, ClubStatusResponse } from "~/lib/app-api/types/clubs";
import type { PublicClub } from "../components/parts";
import { CLUB_REMOVED_MESSAGE, type ClubEntryFacts, type ClubSheetPage } from "./entry";
import type { GateClub } from "./gate";

export type Page =
  | { kind: "loading" }
  | { kind: "activating" }
  | { kind: "request" }
  | { kind: "join" }
  | { kind: "tiers" }
  | { kind: "review"; tierId: string }
  | { kind: "resultJoined" }
  | { kind: "resultRequested" }
  | { kind: "clubRequested" }
  | { kind: "leave" }
  | { kind: "cancelRequest" }
  | { kind: "owner" }
  | { kind: "removed"; message: string }
  | { kind: "blocked" }
  | { kind: "clubUnavailable" }
  | { kind: "manager" }
  | { kind: "managerCheckout"; tierId: string }
  | { kind: "priceChange" }
  | { kind: "updateCard"; sheet: StripePaymentSheet; promise: ReturnType<typeof loadStripe> };

/** Where the sheet opened from: the club page, or the club steps of a members-only event. */
export type MembershipSheetContext =
  | {
      kind: "club";
      /** join: the club sheet; manager: a tier member's manager; priceChange / finish: from a link or a Stripe redirect. */
      open: "join" | "manager" | "priceChange" | "finish";
      preselectTierId?: string | null;
      /** The tier a price-change link names: only a pending change for it opens. */
      priceChangeTierId?: string | null;
    }
  | {
      kind: "event";
      eventTitle: string;
      requiredTierIds: string[];
      /** The membership loaded before the sheet opened; null when it couldn't be. */
      initial: ClubMembershipResponse | null;
      /** The tier counts now: continue the event's own join. */
      onReady: () => void;
      /** Shown on the tiers page when it opens, e.g. a tier paid by redirect that is still activating. */
      initialMessage?: string | null;
      /** Where a Stripe redirect comes back to: the event page. */
      returnUrl: string;
    };

/** A commit a signed-out visitor pressed; it runs once they're signed in. */
export type PendingAction = { kind: "request" } | { kind: "join" } | { kind: "joinFree"; tierId: string } | { kind: "review"; tierId: string };

/** The viewer's standing in the club, kept fresh after every action. */
export type Viewer = ClubEntryFacts & {
  currentUserRole: ClubMemberRole | "NORMAL" | null | undefined;
  isOwner: boolean;
  subscriptionTierId: string | null;
  subscriptionTierName: string | null;
};

export type Data = Pick<ClubMembershipResponse, "tiers" | "subscription" | "pendingPriceChange" | "tiersLoadFailed">;

export const SIGNED_OUT: Omit<Viewer, "askToJoin" | "hasTiers" | "membersCount"> = {
  currentUserStatus: "NOT_PARTICIPATING",
  currentUserRole: null,
  bannedForCurrentUser: false,
  isOwner: false,
  subscriptionTierId: null,
  subscriptionTierName: null,
};

export function viewerFromStatus(status: ClubStatusResponse): Viewer {
  return {
    currentUserStatus: status.currentUserStatus,
    currentUserRole: status.currentUserRole,
    askToJoin: status.askToJoin,
    hasTiers: status.hasTiers,
    bannedForCurrentUser: status.bannedForCurrentUser,
    membersCount: status.membersCount,
    isOwner: status.isOwner,
    subscriptionTierId: status.subscriptionTierId,
    subscriptionTierName: status.subscriptionTierName,
  };
}

export function viewerFromMembership(m: ClubMembershipResponse): Viewer {
  return {
    currentUserStatus: m.club.currentUserStatus,
    currentUserRole: m.club.currentUserRole,
    askToJoin: m.club.askToJoin,
    hasTiers: m.club.hasTiers,
    bannedForCurrentUser: m.club.bannedForCurrentUser,
    membersCount: m.club.membersCount,
    isOwner: m.isOwner,
    subscriptionTierId: m.subscription?.tierId ?? null,
    subscriptionTierName: m.subscription?.tierName ?? null,
  };
}

/** The club facts the pages show, from a loaded membership. */
export function publicFrom(m: ClubMembershipResponse): PublicClub {
  return {
    id: m.club.id,
    title: m.club.title,
    image: m.club.image,
    place: m.club.place,
    askToJoin: m.club.askToJoin,
    hasTiers: m.club.hasTiers,
    membersCount: m.club.membersCount,
  };
}

export const gateFacts = (v: Viewer): GateClub => ({
  currentUserStatus: v.currentUserStatus,
  currentUserRole: v.currentUserRole,
  askToJoin: v.askToJoin,
  subscriptionTierId: v.subscriptionTierId,
});

export function pageFor(step: ClubSheetPage): Page {
  switch (step) {
    case "request":
    case "join":
    case "tiers":
    case "leave":
    case "cancelRequest":
    case "owner":
      return { kind: step };
    case "review":
      return { kind: "tiers" };
    case "resultJoined":
      return { kind: "resultJoined" };
    case "resultRequested":
      return { kind: "resultRequested" };
    case "removed":
      return { kind: "removed", message: CLUB_REMOVED_MESSAGE };
  }
}

export function asSheetPage(page: Page): ClubSheetPage | null {
  switch (page.kind) {
    case "request":
    case "join":
    case "tiers":
    case "review":
    case "resultJoined":
    case "resultRequested":
      return page.kind;
    default:
      return null;
  }
}

export const COMPACT: ReadonlySet<Page["kind"]> = new Set([
  "request",
  "join",
  "leave",
  "cancelRequest",
  "owner",
  "removed",
  "blocked",
  "clubUnavailable",
  "resultJoined",
  "resultRequested",
  "clubRequested",
]);

/** What the tier list and the manager show for the membership read (iOS: loading, the tiers, or Try again). */
export function membershipLoadState(read: {
  signedIn: boolean;
  data: Data | null;
  fetching: boolean;
  failed: boolean;
}): "loading" | "loaded" | "failed" {
  if (!read.signedIn) return "loaded";
  // Tiers that didn't load count as no answer: Try again, or loading while it's asked again.
  const answered = read.data !== null && !(read.data.tiersLoadFailed && read.data.tiers.length === 0);
  if (answered) return "loaded";
  if (read.fetching) return "loading";
  return read.data !== null || read.failed ? "failed" : "loading";
}

"use client";

import { useEffect, useRef } from "react";
import type { ClubMembershipResponse } from "~/lib/app-api/types/clubs";
import { type ClubJoinStep, clubSheetEntry } from "../logic/entry";
import { EVENT_CLUB_REMOVED_MESSAGE, membershipSteps } from "../logic/gate";
import { gateFacts, pageFor, viewerFromMembership } from "../logic/sheet-model";
import { preselectSingle } from "../logic/tiers-page";
import type { MembershipFinish } from "./useMembershipFinish";
import type { MembershipFlow } from "./useMembershipFlow";

/**
 * Where the membership sheet opens, decided once (iOS ClubJoinModel.entry, the event's membership
 * steps, a price-change link, back from a tier payment), and the club re-check when that couldn't load.
 */
export function useMembershipOpening(flow: MembershipFlow, { finishClubMembership }: Pick<MembershipFinish, "finishClubMembership">) {
  const { context, signedIn, nav, onClose } = flow;
  const { replaceAll, push } = nav;

  const openedRef = useRef(false);
  useEffect(() => {
    if (openedRef.current) return;
    openedRef.current = true;

    if (context.kind === "event") {
      const m = context.initial;
      if (!m) {
        flow.forgetMembership();
        replaceAll({ kind: "clubUnavailable" }, []);
        return;
      }
      openEventSteps(m);
      return;
    }

    // Always the membership as it is now, never one read before the sheet opened.
    flow.forgetMembership();

    if (context.open === "manager" || context.open === "priceChange") {
      replaceAll({ kind: "manager" }, []);
      if (!signedIn) return;
      void flow.load().then((m) => {
        flow.primeSelection(m);
        // A tier clicked in the page's Membership section starts picked.
        const preselect = context.preselectTierId;
        if (preselect && m?.tiers.some((t) => t.id === preselect && t.isPickable) && m.club.currentUserRole !== "ADMIN") {
          flow.setSelectedTierId(preselect);
        }
        if (context.open === "priceChange") {
          // Couldn't load: the manager shows its Try again. No change pending for that tier: just the page.
          if (!m) return;
          const wanted = context.priceChangeTierId;
          if (m.pendingPriceChange && (!wanted || m.pendingPriceChange.tierId === wanted)) push({ kind: "priceChange" });
          else onClose();
        }
      });
      return;
    }

    if (context.open === "finish") {
      replaceAll({ kind: "activating" }, ["tiers", "review"]);
      if (signedIn) void finishClubMembership();
      return;
    }

    const entry = clubSheetEntry(flow.viewer, flow.viewer.isOwner);
    replaceAll(pageFor(entry.first), entry.journey);
    const preselect = context.preselectTierId;
    if (preselect && entry.first === "tiers") {
      const tier = flow.publicTiers.find((t) => t.id === preselect);
      if (tier?.isPickable) flow.setSelectedTierId(tier.id);
    }
    if (signedIn) void flow.load();
    // Decided once, when the sheet opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Plans the club steps of a members-only event from a loaded membership. */
  function openEventSteps(m: ClubMembershipResponse) {
    if (context.kind !== "event") return;
    if (m.club.bannedForCurrentUser) {
      replaceAll({ kind: "removed", message: EVENT_CLUB_REMOVED_MESSAGE }, []);
      return;
    }
    const steps = membershipSteps(context.requiredTierIds, gateFacts(viewerFromMembership(m)));
    if (steps.length === 0) {
      context.onReady();
      return;
    }
    const journey: ClubJoinStep[] = steps.map((s) => (s === "clubRequest" ? "request" : s));
    const first = journey[0] ?? "tiers";
    replaceAll(first === "request" ? { kind: "request" } : { kind: "tiers" }, journey);
    const single = preselectSingle(m.tiers, new Set(context.requiredTierIds));
    if (single) flow.setSelectedTierId(single);
  }

  /** Couldn't check the membership: try the club again (only on a click, R83). */
  async function retryClubCheck() {
    if (!signedIn || context.kind !== "event") return;
    flow.setBusy(true);
    flow.setError(null);
    const m = await flow.load();
    flow.setBusy(false);
    if (!m) {
      flow.setError("Still couldn't load the club. Check your connection and try again.");
      return;
    }
    openEventSteps(m);
  }

  return { retryClubCheck };
}

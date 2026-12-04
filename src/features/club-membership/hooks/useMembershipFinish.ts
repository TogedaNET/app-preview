"use client";

import { clubsApi } from "~/lib/app-api/clubs";
import type { MembershipTier } from "~/lib/app-api/types/clubs";
import type { CheckoutOutcome } from "../logic/checkout";
import { MEMBERSHIP_STARTS_LATER, MEMBERSHIP_STILL_ACTIVATING, membershipSteps, needsTier } from "../logic/gate";
import { gateFacts, viewerFromMembership, viewerFromStatus } from "../logic/sheet-model";
import { preselectSingle } from "../logic/tiers-page";
import type { MembershipFlow } from "./useMembershipFlow";

const COULDNT_SUBSCRIBE = "Couldn't start your subscription. Please try again.";

/**
 * A tier that counts (R79, R81): a free tier subscribed in one tap, then the wait until the club (or
 * the event) counts it, and what the event's membership steps do after a club approves.
 */
export function useMembershipFinish(flow: MembershipFlow) {
  const { clubId, context, signedIn, nav, onChanged } = flow;
  const { replaceAll } = nav;

  async function subscribeFree(tier: MembershipTier) {
    flow.setBusy(true);
    flow.setError(null);
    try {
      const res = await clubsApi.subscribeToTier({ clubId, tierId: tier.id, timing: "IMMEDIATE" });
      if (!res.ok) {
        if (!flow.handleRefusal(res)) flow.setError(COULDNT_SUBSCRIBE);
        return;
      }
    } catch {
      flow.setError(COULDNT_SUBSCRIBE);
      return;
    } finally {
      flow.setBusy(false);
    }
    if (context.kind === "event") await finishEventMembership(false);
    else await finishClubMembership();
  }

  /** Waits until the club counts the user as a member (a paid tier activates through Stripe's webhook). */
  async function finishClubMembership() {
    flow.setBusy(true);
    flow.setFinishing(true);
    await flow.load();
    const result = await flow.pollStatus((s) => s.currentUserStatus === "PARTICIPATING");
    if (!flow.mountedRef.current) return;
    if (result.status) flow.setViewer(viewerFromStatus(result.status));
    flow.setFinishing(false);
    flow.setBusy(false);
    onChanged();
    // The welcome shows even if it's still activating (R79).
    replaceAll({ kind: "resultJoined" });
  }

  /** Waits until the new tier counts for the event, then hands back to the event's join (R81). */
  async function finishEventMembership(scheduled: boolean) {
    if (context.kind !== "event") return;
    flow.setBusy(true);
    flow.setFinishing(true);
    await flow.load(scheduled);
    if (scheduled) {
      flow.setMessage(MEMBERSHIP_STARTS_LATER);
      // Back from review to the tier list, so a finished payment can't be paid again.
      nav.popIf("review");
      flow.setFinishing(false);
      flow.setBusy(false);
      return;
    }
    const required = context.requiredTierIds;
    const result = await flow.pollStatus((s) => !needsTier(required, gateFacts(viewerFromStatus(s))));
    if (!flow.mountedRef.current) return;
    if (result.status) flow.setViewer(viewerFromStatus(result.status));
    onChanged();
    if (!result.done) {
      flow.setFinishing(false);
      flow.setBusy(false);
      flow.setMessage(MEMBERSHIP_STILL_ACTIVATING);
      nav.popIf("review");
      return;
    }
    flow.setMessage(null);
    // Stays locked on "Activating your membership…" until the event's own steps take over (R79).
    context.onReady();
  }

  /** After the club approves inside the event gate: plan what's left and move on without a tap. */
  async function continueAfterApproval() {
    if (context.kind !== "event") return;
    const m = await flow.load();
    if (!m) {
      flow.setError("Something went wrong. Please try again.");
      return;
    }
    const steps = membershipSteps(context.requiredTierIds, gateFacts(viewerFromMembership(m))).filter((s) => s !== "clubRequest");
    if (steps.length === 0) {
      context.onReady();
      return;
    }
    const single = preselectSingle(m.tiers, new Set(context.requiredTierIds));
    if (single) flow.setSelectedTierId(single);
    replaceAll({ kind: "tiers" }, ["request", ...steps]);
  }

  function onCheckoutCompleted(outcome: CheckoutOutcome) {
    if (!signedIn) return;
    if (context.kind === "event") void finishEventMembership(outcome === "switchedScheduled");
    else void finishClubMembership();
  }

  return { subscribeFree, finishClubMembership, finishEventMembership, continueAfterApproval, onCheckoutCompleted };
}

export type MembershipFinish = ReturnType<typeof useMembershipFinish>;

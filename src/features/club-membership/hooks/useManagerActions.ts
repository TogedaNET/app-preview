"use client";

import { useCallback } from "react";
import { clubsApi } from "~/lib/app-api/clubs";
import { participationApi } from "~/lib/app-api/participation";
import type { ClubMembershipResponse, MembershipTier } from "~/lib/app-api/types/clubs";
import { formatLongDate, parseDate } from "~/lib/format/dates";
import { stripeFor } from "~/features/payments/components/LazyStripeCheckout";
import type { CheckoutOutcome } from "../logic/checkout";
import { type ManagerCta, retryMessage, retryResult, undoOrResumeMessages, updateCardMessage } from "../logic/manager";
import { activeSubscription, currentTier } from "../logic/subscription";
import { type MembershipFlow, sleep } from "./useMembershipFlow";

const COULDNT_SUBSCRIBE = "Couldn't start your subscription. Please try again.";
const COULDNT_UPDATE_CARD = "Couldn't update your card. Please try again.";

/**
 * What a member does in the tier manager (iOS ClubTiersListView): join or switch a tier, undo a
 * scheduled switch or resume, leave, fix a failed payment, replace the card, answer a price change.
 */
export function useManagerActions(flow: MembershipFlow) {
  const { clubId, signedIn, nav, onChanged, onClose, load, primeSelection } = flow;
  const { push, back } = nav;

  const refreshManager = useCallback(
    async (settleDelay = false) => {
      const m = await load(settleDelay);
      primeSelection(m);
      onChanged();
      return m;
    },
    [load, primeSelection, onChanged],
  );

  async function onManagerCta(cta: ManagerCta) {
    if (!signedIn) return;
    const { tiers, subscription, selectedTierId } = flow;
    const current = currentTier(tiers, subscription);
    if (cta.kind === "priceChange") {
      push({ kind: "priceChange" });
      return;
    }
    if (cta.kind === "join") {
      const tier = tiers.find((t) => t.id === selectedTierId);
      if (!tier) return;
      if (tier.monthlyPrice === 0) {
        flow.setManagerBusy("cta");
        flow.setError(null);
        try {
          const res = await clubsApi.subscribeToTier({ clubId, tierId: tier.id, timing: "IMMEDIATE" });
          if (!res.ok) {
            if (!flow.handleRefusal(res)) flow.setError(COULDNT_SUBSCRIBE);
            return;
          }
          await refreshManager();
        } catch {
          flow.setError(COULDNT_SUBSCRIBE);
        } finally {
          flow.setManagerBusy(null);
        }
        return;
      }
      push({ kind: "managerCheckout", tierId: tier.id });
      return;
    }
    if (cta.kind === "switch") {
      // Every switch takes effect now; the checkout shows the credit for unused time (product decision).
      if (tiers.some((t) => t.id === cta.tierId)) push({ kind: "managerCheckout", tierId: cta.tierId });
      return;
    }
    // Undo a scheduled switch, or resume a subscription set to end.
    const staying = current?.name ?? subscription?.tierName ?? "your current tier";
    const copy = undoOrResumeMessages(cta.kind === "undoSwitch", staying);
    flow.setManagerBusy("cta");
    flow.setError(null);
    try {
      const res = await clubsApi.cancelPendingTierSwitch({ clubId });
      if (!res.ok) {
        flow.setError(copy.failure);
        return;
      }
      await refreshManager(true);
      flow.setNotice(copy.success);
    } catch {
      flow.setError(copy.failure);
    } finally {
      flow.setManagerBusy(null);
    }
  }

  async function onManagerCheckoutCompleted(outcome: CheckoutOutcome, target: MembershipTier) {
    if (!signedIn) return;
    nav.popTo({ kind: "manager" });
    if (outcome === "switchedScheduled") {
      const m = await refreshManager(true);
      const sub = m?.subscription ?? flow.subscription;
      const start = parseDate(sub?.pendingTierStartDate ?? sub?.currentPeriodEnd);
      flow.setNotice(`Scheduled — ${target.name} starts ${start ? formatLongDate(start) : "the end of your period"}.`);
      return;
    }
    // A paid tier activates through Stripe's webhook a moment after the payment. Wait for it
    // (4 tries, a second apart, like the join sheet) so the manager never offers to pay again.
    flow.setManagerBusy("cta");
    let m: ClubMembershipResponse | null = null;
    for (let attempt = 0; attempt < 4; attempt++) {
      if (attempt > 0) await sleep(1000);
      if (!flow.mountedRef.current) return;
      m = await load();
      if (activeSubscription(m?.subscription)?.tierId === target.id) break;
    }
    primeSelection(m);
    onChanged();
    flow.setManagerBusy(null);
  }

  async function leaveFromManager() {
    if (!signedIn) return;
    flow.setConfirmLeave(false);
    flow.setManagerBusy("leave");
    flow.setError(null);
    try {
      const res = await participationApi.leave({ type: "club", id: clubId });
      if (!res.ok) {
        flow.setError("Couldn't leave the club. Please try again.");
        return;
      }
      onChanged();
      onClose();
    } catch {
      flow.setError("Couldn't leave the club. Please try again.");
    } finally {
      flow.setManagerBusy(null);
    }
  }

  async function retryPayment(): Promise<ReturnType<typeof retryResult>> {
    if (!signedIn) return "declined";
    try {
      const res = await clubsApi.retrySubscriptionPayment({ clubId });
      return retryResult(res.ok ? { ok: true, success: res.data.success } : { ok: false });
    } catch {
      return "declined";
    }
  }

  async function onRetryPayment() {
    if (!signedIn) return;
    flow.setManagerBusy("retry");
    flow.setError(null);
    const result = await retryPayment();
    if (result !== "declined") await refreshManager();
    const text = retryMessage(result);
    if (text.tone === "success") flow.setNotice(text.text);
    else flow.setError(text.text);
    flow.setManagerBusy(null);
  }

  async function onUpdateCard() {
    if (!signedIn) return;
    flow.setManagerBusy("card");
    flow.setError(null);
    try {
      const res = await clubsApi.updateSubscriptionCard({ clubId });
      if (!res.ok) {
        flow.setError(COULDNT_UPDATE_CARD);
        return;
      }
      push({ kind: "updateCard", sheet: res.data, promise: stripeFor(res.data) });
    } catch {
      flow.setError(COULDNT_UPDATE_CARD);
    } finally {
      flow.setManagerBusy(null);
    }
  }

  /** New card saved: settle the overdue invoice with it. */
  async function onCardSaved() {
    if (!signedIn) return;
    back();
    flow.setManagerBusy("card");
    const result = await retryPayment();
    await refreshManager();
    const text = updateCardMessage(result);
    if (text.tone === "success") flow.setNotice(text.text);
    else flow.setError(text.text);
    flow.setManagerBusy(null);
  }

  async function resolvePriceChange(decision: "accept" | "decline"): Promise<boolean> {
    const change = flow.data?.pendingPriceChange;
    if (!signedIn || !change) return false;
    try {
      const res = await clubsApi.resolvePriceChange({ clubId, tierId: change.tierId, decision });
      return res.ok;
    } catch {
      return false;
    }
  }

  const afterPriceChange = useCallback(() => {
    back();
    if (signedIn) void refreshManager();
  }, [back, signedIn, refreshManager]);

  return {
    onManagerCta,
    onManagerCheckoutCompleted,
    leaveFromManager,
    onRetryPayment,
    onUpdateCard,
    onCardSaved,
    resolvePriceChange,
    afterPriceChange,
  };
}

export type ManagerActions = ReturnType<typeof useManagerActions>;

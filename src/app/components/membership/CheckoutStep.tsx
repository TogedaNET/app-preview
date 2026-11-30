"use client";

import type { loadStripe } from "@stripe/stripe-js";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { StripePaymentSheet, SubscriptionTiming } from "~/lib/api/types";
import { appApi } from "~/lib/app-api";
import type { ClubTierFeesResponse, MembershipTier } from "~/lib/app-api/types";
import {
  breakdown,
  type CheckoutMode,
  type CheckoutOutcome,
  checkoutCtaTitle,
  checkoutNotice,
  checkoutOutcome,
  isPaidToPaid,
} from "~/lib/club-membership/checkout";
import { banMessage } from "~/lib/club-membership/errors";
import { euro, tierAccent } from "~/lib/club-membership/format";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { Spinner } from "../ui/Spinner";
import { NoticeBlock, SheetFooter, TierRow } from "./parts";

// Stripe loads only when someone actually pays.
const StripeCheckout = dynamic(() => import("../payment/StripeCheckout").then((m) => m.StripeCheckout), {
  ssr: false,
  loading: () => (
    <div className="flex justify-center py-10">
      <Spinner className="h-6 w-6" label="Loading payment form" />
    </div>
  ),
});

const GENERIC_FAILURE = "Couldn't complete your request. Please try again.";

type StripeStep = {
  purpose: "pay" | "card";
  sheet: StripePaymentSheet;
  promise: ReturnType<typeof loadStripe>;
};

/** Stripe.js on the organizer's connected account, loaded only when needed. */
export function stripeFor(sheet: StripePaymentSheet): ReturnType<typeof loadStripe> {
  return import("@stripe/stripe-js").then(({ loadStripe }) =>
    loadStripe(sheet.publishableKey, { stripeAccount: sheet.ownerStripeAccountId }),
  );
}

/**
 * The tier checkout (iOS TierCheckoutView): the tier, what happens, the server's prices, then
 * subscribe and, when the backend asks for it, pay with Stripe Elements in place of PaymentSheet.
 */
export function CheckoutStep({
  token,
  clubId,
  target,
  mode,
  timing,
  currentPeriodEnd,
  returnUrl,
  finishing = false,
  onBusyChange,
  onCompleted,
  onBanned,
}: {
  token: string;
  clubId: string;
  target: MembershipTier;
  mode: CheckoutMode;
  timing: SubscriptionTiming;
  currentPeriodEnd: string | null | undefined;
  returnUrl: string;
  /** The join sheet keeps this step on screen while the membership activates. */
  finishing?: boolean;
  onBusyChange: (busy: boolean) => void;
  onCompleted: (outcome: CheckoutOutcome) => void;
  onBanned: (message: string) => void;
}) {
  const [fees, setFees] = useState<ClubTierFeesResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [paymentFailed, setPaymentFailed] = useState(false);
  const [running, setRunning] = useState(false);
  const [updatingCard, setUpdatingCard] = useState(false);
  const [stripeStep, setStripeStep] = useState<StripeStep | null>(null);
  // What subscribe said about timing, kept until the Stripe form completes.
  const scheduledRef = useRef<boolean | undefined>(undefined);

  const accent = tierAccent(target.colour);
  const targetPaid = target.monthlyPrice > 0;
  const paidToPaid = isPaidToPaid(mode, target);
  const notice = checkoutNotice(mode, timing, target, currentPeriodEnd);
  const prices = breakdown(fees, target.monthlyPrice);

  // The server-computed breakdown. A failure keeps the list price (iOS).
  useEffect(() => {
    if (!targetPaid) return;
    const controller = new AbortController();
    appApi
      .getClubTierFees(token, clubId, target.id, controller.signal)
      .then((res) => {
        if (res.ok) setFees(res.data);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [token, clubId, target.id, targetPaid]);

  useEffect(() => {
    onBusyChange(running || updatingCard || stripeStep !== null);
  }, [running, updatingCard, stripeStep, onBusyChange]);
  useEffect(() => () => onBusyChange(false), [onBusyChange]);

  function finish(scheduled: boolean | undefined) {
    onCompleted(checkoutOutcome(mode, timing, scheduled));
  }

  async function runAction() {
    setError(null);
    setSuccess(null);
    setPaymentFailed(false);
    setRunning(true);
    try {
      const res = await appApi.subscribeToTier(token, { clubId, tierId: target.id, timing });
      if (!res.ok) {
        const ban = banMessage(res);
        if (ban) {
          onBanned(ban);
          return;
        }
        // A paid → paid switch charges the card on file; a decline comes back as a backend 5xx.
        if (paidToPaid && res.status === 502) {
          setPaymentFailed(true);
          const message = res.data.error;
          setError(
            message && message !== GENERIC_FAILURE ? message : "Payment failed. Please update your card and try again.",
          );
          return;
        }
        // iOS shows its own copy here; the backend's text is only for a ban or a declined card.
        setError(GENERIC_FAILURE);
        return;
      }
      const sheet = res.data.paymentSheet;
      if (sheet) {
        setStripeStep({ purpose: "pay", sheet, promise: stripeFor(sheet) });
        // The outcome comes from the Stripe form; keep what the backend said about timing.
        scheduledRef.current = res.data.scheduledForNextPeriod;
        return;
      }
      finish(res.data.scheduledForNextPeriod);
    } catch {
      setError(GENERIC_FAILURE);
    } finally {
      setRunning(false);
    }
  }

  async function startCardUpdate() {
    setError(null);
    setSuccess(null);
    setUpdatingCard(true);
    try {
      const res = await appApi.updateSubscriptionCard(token, { clubId });
      if (!res.ok) {
        setError("Couldn't update your card. Please try again.");
        return;
      }
      setStripeStep({ purpose: "card", sheet: res.data, promise: stripeFor(res.data) });
    } catch {
      setError("Couldn't update your card. Please try again.");
    } finally {
      setUpdatingCard(false);
    }
  }

  function onStripeSuccess() {
    const step = stripeStep;
    setStripeStep(null);
    if (step?.purpose === "card") {
      setPaymentFailed(false);
      setSuccess("Card updated");
      return;
    }
    finish(scheduledRef.current);
  }

  if (stripeStep) {
    const isCard = stripeStep.purpose === "card";
    return (
      <div className="flex flex-col gap-4">
        <TierRow tier={target} selected />
        <StripeCheckout
          stripePromise={stripeStep.promise}
          clientSecret={stripeStep.sheet.clientSecret}
          returnUrl={returnUrl}
          totalAmount={prices.total}
          currencySymbol="€"
          payLabel={isCard ? "Save card" : `Pay ${euro(prices.total)}`}
          onSuccess={onStripeSuccess}
          onCancel={() => setStripeStep(null)}
        />
        <p className="text-center text-xs text-stone-500">
          Secured by <span className="font-semibold text-stone-400">Stripe</span>
        </p>
      </div>
    );
  }

  return (
    <div className="relative flex flex-col gap-4">
      <TierRow tier={target} selected />
      <NoticeBlock
        icon={notice.icon === "warning" ? "exclamation-triangle" : notice.icon === "clock" ? "clock" : "information-circle"}
        accent={accent}
        warning={notice.tone === "warning"}
        text={notice.text}
      />
      {targetPaid && (
        <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/5 px-4.5 py-4">
          <Row label="Subtotal" value={euro(prices.subtotal)} />
          <div>
            <Row label="Estimated tax" value="€0.00" muted />
            <p className="mt-1 flex items-center gap-1 text-xs text-stone-500">
              <span aria-hidden>✓</span> Tax covered by the club owner
            </p>
          </div>
          {prices.credit !== null && <Row label="Credit available" value={`−${euro(prices.credit)}`} />}
          <div className="h-px bg-white/10" />
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-white">Total</span>
            <span className="text-lg font-bold tabular-nums text-white">{euro(prices.total)}</span>
          </div>
          {prices.remainingCredit !== null && (
            <p className="text-xs text-stone-500">{euro(prices.remainingCredit)} credit remains for future charges.</p>
          )}
        </div>
      )}
      {error && <Banner tone="error">{error}</Banner>}
      {success && <Banner tone="success">{success}</Banner>}

      {finishing && (
        <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-stone-900/60 backdrop-blur-[2px]">
          <div role="status" className="flex flex-col items-center gap-2.5 rounded-2xl border border-white/10 bg-stone-800/90 px-6 py-5">
            <Spinner className="h-5 w-5" />
            <span className="text-sm font-semibold text-white">Activating your membership…</span>
          </div>
        </div>
      )}

      <SheetFooter>
        {paymentFailed ? (
          <Button size="lg" fullWidth loading={updatingCard} loadingLabel="Processing…" onClick={() => void startCardUpdate()}>
            Update your card
          </Button>
        ) : (
          <>
            <Button
              size="lg"
              fullWidth
              loading={running}
              loadingLabel="Processing…"
              disabled={finishing}
              onClick={() => void runAction()}
            >
              {checkoutCtaTitle(mode, timing, target)}
            </Button>
            {paidToPaid && (
              <Button
                variant="ghost"
                size="md"
                fullWidth
                disabled={updatingCard || running || finishing}
                onClick={() => void startCardUpdate()}
              >
                Change your card
              </Button>
            )}
          </>
        )}
      </SheetFooter>
    </div>
  );
}

function Row({ label, value, muted = false }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className={`text-sm ${muted ? "text-stone-400" : "text-stone-200"}`}>{label}</span>
      <span className={`text-sm font-semibold tabular-nums ${muted ? "text-stone-400" : "text-white"}`}>{value}</span>
    </div>
  );
}

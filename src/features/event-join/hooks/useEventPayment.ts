"use client";

import type { StripeError, loadStripe } from "@stripe/stripe-js";
import { useEffect, useRef, useState } from "react";
import type { StripePaymentSheet } from "~/lib/api/types";
import { eventsApi } from "~/lib/app-api/events";
import { failureMessage, isAccountBlocked } from "~/lib/app-api/errors";
import { checkoutAmount } from "~/lib/format/money";
import { stripeFor } from "~/features/payments/components/LazyStripeCheckout";
import { friendlyPaymentError } from "~/features/payments/logic/errors";
import { paymentIntentIdFromSecret } from "~/features/payments/logic/intent";
import { HOLD_EXPIRED_MESSAGE, holdExpired } from "~/features/tickets/logic/hold";
import { payTitle } from "../logic/rules";
import { refreshAfterPayment } from "./prepare";
import type { SeatHold } from "./useSeatHold";
import type { EventSheetFlow } from "./useEventSheetFlow";

export type Payment = {
  kind: "flat" | "tickets";
  sheet: StripePaymentSheet;
  stripePromise: ReturnType<typeof loadStripe>;
  total: number;
  payLabel: string;
  requestedAt: number;
};

/**
 * Paying in the event sheet (R40, R59, R65): the ticket cart's PaymentIntent (which holds the seats)
 * or a flat price's, the card form, leaving it, and the wait for the webhook after paying.
 */
export function useEventPayment(flow: EventSheetFlow, hold: SeatHold) {
  const { queryClient, postId, eventRef, checkout, mountedRef } = flow;
  const [payment, setPayment] = useState<Payment | null>(null);
  const [confirming, setConfirmingState] = useState(false);

  const setConfirming = (value: boolean) => {
    hold.setConfirming(value);
    setConfirmingState(value);
  };

  // Restored from the back-forward cache after leaving: its seats were given back on the way out.
  const paymentRef = useRef<Payment | null>(null);
  paymentRef.current = payment;
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      const current = paymentRef.current;
      if (!e.persisted || current?.kind !== "tickets" || hold.isHeld()) return;
      setPayment(null);
      flow.nav.popIf("payment");
      checkout.setError(HOLD_EXPIRED_MESSAGE);
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
    // checkout.setError, popIf and the hold are stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function open(kind: Payment["kind"], sheet: StripePaymentSheet, total: number, requestedAt: number) {
    const stripePromise = stripeFor(sheet);
    watchStripe(stripePromise, kind);
    setPayment({
      kind,
      sheet,
      stripePromise,
      total,
      payLabel: payTitle(checkoutAmount(total, flow.symbol), eventRef.current.askToJoin),
      requestedAt,
    });
    flow.push({ kind: "payment" });
  }

  async function payForTickets(total: number) {
    flow.setBusy(true);
    checkout.setSubmitting(true);
    checkout.setError(null);
    const requestedAt = Date.now();
    const cart = checkout.current();
    try {
      const res = await eventsApi.getTicketCartPaymentSheet({ postId, items: cart.items, promoCode: cart.promoCode ?? undefined });
      if (!res.ok) {
        if (isAccountBlocked(res)) {
          flow.handleRefusal(res);
          return;
        }
        checkout.setError(friendlyPaymentError(failureMessage(res, "Couldn't start the payment. Please try again.")));
        await flow.showRemovedIfBanned();
        return;
      }
      const sheet = res.data;
      const paymentIntentId = paymentIntentIdFromSecret(sheet.clientSecret);
      // The buyer left while it loaded: give the seats back and don't show the form.
      if (!mountedRef.current) {
        if (paymentIntentId) void eventsApi.releaseCheckoutHold(postId, paymentIntentId).catch(() => undefined);
        return;
      }
      hold.set(paymentIntentId ? { paymentIntentId, requestedAt } : null);
      open("tickets", sheet, total, requestedAt);
    } catch {
      checkout.setError("Couldn't start the payment. Please try again.");
    } finally {
      checkout.setSubmitting(false);
      flow.setBusy(false);
    }
  }

  async function payFlatPrice(total: number) {
    flow.setBusy(true);
    flow.setError(null);
    try {
      // Fetched only now, never before (R40).
      const res = await eventsApi.getPaymentSheet(postId);
      if (!res.ok) {
        if (!flow.handleRefusal(res)) flow.setError(friendlyPaymentError(failureMessage(res, "Couldn't start the payment. Please try again.")));
        return;
      }
      if (!mountedRef.current) return;
      open("flat", res.data, total, Date.now());
    } catch {
      flow.setError("Couldn't start the payment. Please try again.");
    } finally {
      flow.setBusy(false);
    }
  }

  /** Back from the card form without paying: the seats go back; past the hold, say it expired. */
  function leavePayment() {
    const expired = payment?.kind === "tickets" && holdExpired(payment.requestedAt, Date.now());
    // Leaving the form ends any confirm (a failed one calls back while it still counts as running).
    setConfirming(false);
    hold.release();
    setPayment(null);
    flow.nav.popIf("payment");
    flow.setError(null);
    if (expired) checkout.setError(HOLD_EXPIRED_MESSAGE);
  }

  function onPaymentError(stripeError: StripeError): boolean {
    // Paying in a form kept open past the hold fails; show why on the checkout instead.
    if (payment?.kind === "tickets" && holdExpired(payment.requestedAt, Date.now())) {
      leavePayment();
      return true;
    }
    void stripeError;
    return false;
  }

  /** Stripe.js couldn't load (offline, blocked): back to the checkout instead of a form that never comes. */
  function watchStripe(promise: ReturnType<typeof loadStripe>, kind: Payment["kind"]) {
    void promise
      .then((stripe) => {
        if (!stripe) throw new Error("Stripe unavailable");
      })
      .catch(() => {
        if (!mountedRef.current) return;
        leavePayment();
        if (kind === "tickets") checkout.setError("Couldn't start the payment. Please try again.");
        else flow.setError("Couldn't start the payment. Please try again.");
      });
  }

  async function onPaid() {
    const kind = payment?.kind;
    hold.set(null);
    // Everything stays locked while the webhook adds the participant (R59).
    setConfirming(true);
    flow.setBusy(true);
    if (kind === "tickets") checkout.setCompleted(true);
    const fresh = await refreshAfterPayment(queryClient, postId, eventRef.current);
    setConfirming(false);
    flow.setBusy(false);
    setPayment(null);
    flow.completeJoin(fresh, true);
  }

  return {
    payment,
    confirming,
    payForTickets,
    payFlatPrice,
    leavePayment,
    onPaymentError,
    onProcessingChange: setConfirming,
    onPaid,
  };
}

export type EventPayment = ReturnType<typeof useEventPayment>;

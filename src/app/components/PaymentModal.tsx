"use client";

import { useEffect, useState } from "react";
import { loadStripe } from "@stripe/stripe-js";
import type { Currency, EventStatus, PostFees, StripePaymentSheet } from "~/lib/api";
import {
  FeeRow,
  ModalSheet,
  PaymentFinePrint,
  Spinner,
  StripeCheckout,
  friendlyPaymentError,
} from "./payment/StripeCheckout";

export type { PostFees } from "~/lib/api";

// Checkout for a FLAT-PRICE paid event (one price, one seat). Events that sell ticket types go
// through TicketCheckoutModal instead — the backend rejects this payment sheet for them.
// Promo codes are ticket-only on the backend, so there is no promo field here.

interface PaymentModalProps {
  postId: string;
  payment: number;
  currency: Currency;
  token: string;
  ownerPaysStripeFee?: boolean;
  status?: EventStatus;
  allowJoinAfterStart?: boolean;
  count?: number;
  maximumPeople?: number;
  askToJoin?: boolean;
  onSuccess: () => void;
  onClose: () => void;
}

export default function PaymentModal({
  postId,
  payment,
  currency,
  token,
  ownerPaysStripeFee,
  status,
  allowJoinAfterStart,
  count,
  maximumPeople,
  askToJoin,
  onSuccess,
  onClose,
}: PaymentModalProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [fees, setFees] = useState<PostFees | null>(null);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [stripePromise, setStripePromise] = useState<ReturnType<typeof loadStripe> | null>(null);
  // Stale-data lock: detected after refetching the event on modal open
  const [freshBlockedReason, setFreshBlockedReason] = useState<"policy" | "full" | "ended" | null>(null);

  // Prop-based blocking (stale page data) — used for the instant early-return before any fetch
  const joinBlockedByPolicy = status === "HAS_STARTED" && allowJoinAfterStart === false;
  const maxParticipantsReached = !!maximumPeople && maximumPeople > 0 && (count ?? 0) >= maximumPeople;
  const hasEnded = status === "HAS_ENDED";
  const isLockedByProps = joinBlockedByPolicy || maxParticipantsReached || hasEnded;

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  // On every open: refetch the event to catch stale state (e.g. tickets sold out since page load)
  useEffect(() => {
    if (isLockedByProps) return;

    async function init() {
      try {
        // 1. Refetch event to get the latest participant count, status, and join policy
        const eventRes = await fetch(`/api/event-details?postId=${postId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (eventRes.ok) {
          const fresh = (await eventRes.json()) as {
            status: string;
            allowJoinAfterStart: boolean;
            participantsCount: number;
            maximumPeople: number;
          };
          const freshEnded = fresh.status === "HAS_ENDED";
          const freshBlocked = fresh.status === "HAS_STARTED" && fresh.allowJoinAfterStart === false;
          const freshFull = fresh.maximumPeople > 0 && fresh.participantsCount >= fresh.maximumPeople;
          if (freshEnded) { setFreshBlockedReason("ended"); setIsLoading(false); return; }
          if (freshBlocked) { setFreshBlockedReason("policy"); setIsLoading(false); return; }
          if (freshFull) { setFreshBlockedReason("full"); setIsLoading(false); return; }
        }

        // 2. Event is still joinable — fetch fees and payment sheet in parallel
        const [feesRes, sheetRes] = await Promise.all([
          fetch(`/api/post-fees?postId=${postId}`, { headers: { Authorization: `Bearer ${token}` } }),
          fetch(`/api/payment-sheet/event?postId=${postId}`, { headers: { Authorization: `Bearer ${token}` } }),
        ]);

        if (feesRes.ok) {
          setFees((await feesRes.json()) as PostFees);
        }

        if (!sheetRes.ok) {
          const errData = (await sheetRes.json().catch(() => ({}))) as { error?: string };
          throw new Error(errData.error ?? "Failed to initialize payment");
        }
        const sheet = (await sheetRes.json()) as StripePaymentSheet;
        setStripePromise(loadStripe(sheet.publishableKey, { stripeAccount: sheet.ownerStripeAccountId }));
        setClientSecret(sheet.clientSecret);
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : "Something went wrong");
      } finally {
        setIsLoading(false);
      }
    }

    void init();
  }, [postId, token, isLockedByProps]);

  const symbol = currency?.symbol ?? "";
  const hostAbsorbsFees = ownerPaysStripeFee === true;
  const totalAmount = fees ? (hostAbsorbsFees ? fees.postPrice : fees.totalPrice) : payment;

  // ── Locked state — show immediately when props already indicate it (no fetch needed) ──
  if (isLockedByProps) {
    const lockedMessage = joinBlockedByPolicy
      ? "This event has already started and is no longer accepting new participants."
      : hasEnded
      ? "This event has ended and payments are closed."
      : "All tickets have been sold. Check back in case someone cancels.";

    return (
      <ModalSheet
        title={joinBlockedByPolicy ? "Event Ongoing" : hasEnded ? "Event Ended" : "Sold Out"}
        subtitle="Payment unavailable"
        onClose={onClose}
      >
        <div className="flex flex-col gap-6 pb-4">
          <div className="rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-300">{lockedMessage}</div>
          <button
            onClick={onClose}
            className="w-full rounded-2xl border border-white/15 py-3.5 text-sm font-semibold text-stone-300 transition-colors hover:bg-white/5"
          >
            Close
          </button>
        </div>
      </ModalSheet>
    );
  }

  return (
    <ModalSheet title="Complete your payment" subtitle="Pay securely to join this event" onClose={onClose}>
      {/* Fee breakdown */}
      <div className="mb-5 rounded-2xl border border-white/10 bg-white/5 p-4">
        <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-stone-400">Order summary</p>
        <div className="space-y-2">
          <FeeRow label="Ticket" amount={fees?.originalPrice ?? fees?.postPrice ?? payment} symbol={symbol} />
          {fees?.discountedAmount != null && fees.discountedAmount > 0 && (
            <div className="flex items-center justify-between text-emerald-300">
              <span className="text-sm">Member discount</span>
              <span className="text-sm">-{symbol}{fees.discountedAmount.toFixed(2)}</span>
            </div>
          )}
          {fees && (
            <FeeRow label="Service fee" amount={hostAbsorbsFees ? 0 : fees.stripeFee + fees.togedaFee} symbol={symbol} />
          )}
          {hostAbsorbsFees && <p className="text-xs text-stone-500">Service fee covered by the host</p>}
          <div className="mt-2 border-t border-white/10 pt-2">
            <FeeRow label="Total" amount={totalAmount} symbol={symbol} bold />
          </div>
        </div>
      </div>

      {/* Status notices */}
      {status === "HAS_STARTED" && (
        <div className="mb-4 rounded-xl bg-amber-500/15 px-4 py-3 text-sm text-amber-300">
          This event has already started, but you&apos;re still welcome to join. Pay now and be part of it.
        </div>
      )}
      {askToJoin && !freshBlockedReason && (
        <div className="mb-4 flex items-start gap-2 rounded-xl bg-white/5 px-4 py-3 text-sm text-stone-400">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="mt-0.5 h-4 w-4 shrink-0">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
          </svg>
          Request a ticket — once the organizer approves, your ticket will be automatically purchased.
        </div>
      )}

      {isLoading && (
        <div className="flex items-center justify-center py-10 text-stone-400">
          <Spinner className="h-8 w-8" />
        </div>
      )}

      {loadError && (
        <div className="mb-4 rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-300">{friendlyPaymentError(loadError)}</div>
      )}

      {freshBlockedReason && !isLoading && (
        <div className="flex flex-col gap-4">
          <div className="rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-300">
            {freshBlockedReason === "policy"
              ? "This event has already started and is no longer accepting new participants."
              : freshBlockedReason === "ended"
              ? "This event has ended and payments are closed."
              : "All tickets have been sold. Check back in case someone cancels."}
          </div>
          <button
            onClick={onClose}
            className="w-full rounded-2xl border border-white/15 py-3.5 text-sm font-semibold text-stone-300 transition-colors hover:bg-white/5"
          >
            Close
          </button>
        </div>
      )}

      {!freshBlockedReason && !isLoading && !loadError && clientSecret && stripePromise && (
        <StripeCheckout
          stripePromise={stripePromise}
          clientSecret={clientSecret}
          totalAmount={totalAmount}
          currencySymbol={symbol}
          onSuccess={onSuccess}
          onCancel={onClose}
        />
      )}

      <PaymentFinePrint />
    </ModalSheet>
  );
}

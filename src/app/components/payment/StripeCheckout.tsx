"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import type { Appearance, loadStripe, StripeError, StripeExpressCheckoutElementConfirmEvent } from "@stripe/stripe-js";
import {
  Elements,
  PaymentElement,
  ExpressCheckoutElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import { Spinner } from "../ui/Spinner";

// Shared pieces of the web checkout: the bottom-sheet modal shell, the fee row, and the Stripe
// Elements form. Used by the flat-price PaymentModal, the multi-ticket TicketCheckoutModal and the
// club tier checkout (subscriptions, and saving a new card with a SetupIntent).

// ── Friendly error mapping ────────────────────────────────────────────────────
// The backend surfaces raw Stripe errors when a host's connected account isn't ready
// to take payments (no payment methods activated for the currency, onboarding
// incomplete, or no Stripe account at all). Those messages are meaningless to a buyer,
// so translate the known ones into a clear "contact the organizer" nudge.
export function friendlyPaymentError(raw: string | null): string | null {
  if (!raw) return raw;
  const r = raw.toLowerCase();
  if (r.includes("payment method") || r.includes("payment_method")) {
    return "This event can't take card payments right now — the organizer's payment setup isn't finished. Please reach out to the organizer before trying again.";
  }
  if (r.includes("stripe account") || r.includes("connected account")) {
    return "This event isn't set up to accept payments yet. Please contact the organizer.";
  }
  return raw;
}

/** The PaymentIntent id inside a client secret (`pi_…_secret_…`). */
export function paymentIntentIdFromSecret(clientSecret: string): string | null {
  const id = clientSecret.split("_secret_")[0];
  return id?.startsWith("pi_") ? id : null;
}

// ── Small UI bits ─────────────────────────────────────────────────────────────

export function FeeRow({ label, amount, symbol, bold }: { label: string; amount: number; symbol: string; bold?: boolean }) {
  return (
    <div className={`flex items-center justify-between ${bold ? "font-semibold text-white" : "text-stone-300"}`}>
      <span className="text-sm">{label}</span>
      <span className="text-sm">{symbol}{amount.toFixed(2)}</span>
    </div>
  );
}

// Moved to the shared UI primitives; re-exported so the existing imports keep working.
export { Spinner };

// ── Modal shell ───────────────────────────────────────────────────────────────

/** Bottom sheet on mobile, centred dialog on desktop, rendered into document.body. */
export function ModalSheet({
  title,
  subtitle,
  onClose,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  /** Pinned below the scrolling body (e.g. the primary action). */
  footer?: React.ReactNode;
}) {
  return createPortal(
    <div className="fixed inset-0 z-9999 flex items-end justify-center sm:items-center" onClick={onClose}>
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative z-10 flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-3xl border border-white/10 bg-stone-900 shadow-2xl sm:max-h-[90vh] sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 px-6 pt-6 pb-0">
          <div className="mx-auto mb-5 h-1 w-10 rounded-full bg-white/20 sm:hidden" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
            </svg>
          </button>
          <div className="mb-6 pr-10">
            <h2 className="text-xl font-bold text-white">{title}</h2>
            {subtitle && <p className="mt-1 text-sm text-stone-400">{subtitle}</p>}
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">{children}</div>
        {footer && <div className="shrink-0 border-t border-white/10 px-6 pt-4 pb-8 sm:pb-6">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function PaymentFinePrint() {
  return (
    <>
      {/* Refunds are host-initiated (backend allows only the organizer to refund) */}
      <p className="mt-4 text-center text-xs text-stone-500">
        Refunds are handled by the event organizer. Contact them via the Togeda app if you need one.
      </p>
      <p className="mt-2 text-center text-xs text-stone-500">
        Secured by <span className="font-semibold text-stone-400">Stripe</span>
      </p>
    </>
  );
}

// ── Checkout form (must be inside <Elements>) ─────────────────────────────────

function CheckoutForm({
  intent,
  returnUrl,
  totalAmount,
  currencySymbol,
  payLabel,
  cancelLabel,
  onSuccess,
  onCancel,
  onConfirmError,
}: {
  /** "setup" saves a card (a SetupIntent, nothing charged). */
  intent: "payment" | "setup";
  returnUrl?: string;
  totalAmount: number;
  currencySymbol: string;
  payLabel?: string;
  cancelLabel: string;
  onSuccess: () => void;
  onCancel: () => void;
  /** Return true when the caller handled the error itself (the form then shows nothing). */
  onConfirmError?: (error: StripeError) => boolean;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function fail(confirmError: StripeError) {
    if (onConfirmError?.(confirmError)) return;
    setError(confirmError.message ?? "Payment failed. Please try again.");
  }

  async function confirm() {
    if (!stripe || !elements) return;
    const confirmParams = { return_url: returnUrl ?? window.location.href };
    const { error: confirmError } =
      intent === "setup"
        ? await stripe.confirmSetup({ elements, confirmParams, redirect: "if_required" })
        : await stripe.confirmPayment({ elements, confirmParams, redirect: "if_required" });
    if (confirmError) fail(confirmError);
    else onSuccess();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;
    setIsProcessing(true);
    setError(null);
    await confirm();
    setIsProcessing(false);
  }

  async function handleExpressConfirm(_event: StripeExpressCheckoutElementConfirmEvent) {
    if (!stripe || !elements) return;
    const { error: submitError } = await elements.submit();
    if (submitError) {
      fail(submitError);
      return;
    }
    await confirm();
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {/* Apple and Google Pay take payments; a card update is card entry only. */}
      {intent === "payment" && (
        <ExpressCheckoutElement
          onConfirm={handleExpressConfirm}
          options={{
            buttonType: { applePay: "buy", googlePay: "buy" },
            buttonTheme: { applePay: "white-outline", googlePay: "white" },
          }}
        />
      )}
      <div className="min-h-[200px]">
        <PaymentElement options={{ layout: "tabs" }} />
      </div>

      {error && <div className="rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-300">{error}</div>}

      <div className="flex gap-3 pt-1">
        <button
          type="button"
          onClick={onCancel}
          disabled={isProcessing}
          className="flex-1 rounded-2xl border border-white/15 py-3.5 text-sm font-semibold text-stone-300 transition-colors hover:bg-white/5 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        >
          {cancelLabel}
        </button>
        <button
          type="submit"
          disabled={!stripe || !elements || isProcessing}
          className="flex-1 rounded-2xl bg-white py-3.5 text-sm font-bold text-stone-900 transition-all hover:bg-stone-100 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        >
          {isProcessing ? (
            <span className="flex items-center justify-center gap-2">
              <Spinner />
              Processing…
            </span>
          ) : (
            payLabel ?? `Pay ${currencySymbol}${totalAmount.toFixed(2)} & Join`
          )}
        </button>
      </div>
    </form>
  );
}

// ── Elements wrapper ──────────────────────────────────────────────────────────

const ELEMENTS_APPEARANCE: Appearance = {
  theme: "night",
  variables: {
    colorPrimary: "#ffffff",
    colorBackground: "#292524",
    colorText: "#e7e5e4",
    colorTextSecondary: "#a8a29e",
    colorTextPlaceholder: "#57534e",
    colorDanger: "#f87171",
    colorIconTab: "#a8a29e",
    colorIconTabHover: "#e7e5e4",
    colorIconTabSelected: "#ffffff",
    fontFamily: "'Geist', sans-serif",
    fontSizeBase: "14px",
    borderRadius: "12px",
    spacingGridRow: "16px",
  },
  rules: {
    ".Input": {
      backgroundColor: "#292524",
      border: "1px solid rgba(255,255,255,0.10)",
      boxShadow: "none",
    },
    ".Input:focus": {
      border: "1px solid rgba(255,255,255,0.30)",
      boxShadow: "0 0 0 3px rgba(255,255,255,0.05)",
      outline: "none",
    },
    ".Tab": {
      border: "1px solid rgba(255,255,255,0.08)",
      backgroundColor: "transparent",
      boxShadow: "none",
      color: "#a8a29e",
    },
    ".Tab:hover": { border: "1px solid rgba(255,255,255,0.18)", color: "#e7e5e4" },
    ".Tab--selected": {
      border: "1px solid rgba(255,255,255,0.22)",
      backgroundColor: "rgba(255,255,255,0.05)",
      boxShadow: "none",
      color: "#ffffff",
    },
    ".Tab--selected:hover": { color: "#ffffff" },
    ".Label": {
      color: "#78716c",
      fontSize: "11px",
      fontWeight: "600",
      letterSpacing: "0.07em",
      textTransform: "uppercase",
    },
    ".Error": { color: "#f87171" },
  },
};

/**
 * Stripe Payment Element + Apple/Google Pay for one PaymentIntent, or card entry for a SetupIntent
 * (a `seti_` secret: saving a new card, nothing charged). The intent lives on the organizer's
 * connected account, so `stripePromise` must come from
 * `loadStripe(publishableKey, { stripeAccount: ownerStripeAccountId })`.
 */
export function StripeCheckout({
  stripePromise,
  clientSecret,
  returnUrl,
  totalAmount,
  currencySymbol,
  payLabel,
  cancelLabel = "Cancel",
  onSuccess,
  onCancel,
  onConfirmError,
}: {
  stripePromise: ReturnType<typeof loadStripe>;
  clientSecret: string;
  /** Where Stripe sends the buyer back after a redirect-based method. Defaults to this page. */
  returnUrl?: string;
  totalAmount: number;
  currencySymbol: string;
  payLabel?: string;
  cancelLabel?: string;
  onSuccess: () => void;
  onCancel: () => void;
  onConfirmError?: (error: StripeError) => boolean;
}) {
  return (
    <Elements
      key={clientSecret}
      stripe={stripePromise}
      options={{
        clientSecret,
        fonts: [{ cssSrc: "https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&display=swap" }],
        appearance: ELEMENTS_APPEARANCE,
      }}
    >
      <CheckoutForm
        intent={clientSecret.startsWith("seti_") ? "setup" : "payment"}
        returnUrl={returnUrl}
        totalAmount={totalAmount}
        currencySymbol={currencySymbol}
        payLabel={payLabel}
        cancelLabel={cancelLabel}
        onSuccess={onSuccess}
        onCancel={onCancel}
        onConfirmError={onConfirmError}
      />
    </Elements>
  );
}

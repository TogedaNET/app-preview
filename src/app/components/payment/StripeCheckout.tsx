"use client";

import { useState } from "react";
import type { Appearance, loadStripe, StripeError, StripeExpressCheckoutElementConfirmEvent } from "@stripe/stripe-js";
import {
  Elements,
  PaymentElement,
  ExpressCheckoutElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import { Spinner } from "~/components/ui/Spinner";
import { friendlyPaymentError } from "~/lib/event-join/failure";
import { paymentIntentIdFromSecret } from "~/lib/event-join/hold";

// The Stripe Elements form of the web checkout. Used by the event join sheet (a flat price or a ticket
// cart) and the club tier checkout (subscriptions, and saving a new card with a SetupIntent).

// Moved to the pure event-join helpers; re-exported so the existing imports keep working.
export { friendlyPaymentError };

// Moved to the pure event-join helpers; re-exported so the existing imports keep working.
export { paymentIntentIdFromSecret };

// Moved to the shared UI primitives; re-exported so the existing imports keep working.
export { Spinner };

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
  onProcessingChange,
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
  onProcessingChange?: (processing: boolean) => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [isProcessing, setProcessingState] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function setIsProcessing(processing: boolean) {
    setProcessingState(processing);
    onProcessingChange?.(processing);
  }

  function fail(confirmError: StripeError) {
    if (onConfirmError?.(confirmError)) return;
    setError(confirmError.message ?? "Payment failed. Please try again.");
  }

  /** True once paid: the form then stays locked while the caller finishes. */
  async function confirm(): Promise<boolean> {
    if (!stripe || !elements) return false;
    const confirmParams = { return_url: returnUrl ?? window.location.href };
    const { error: confirmError } =
      intent === "setup"
        ? await stripe.confirmSetup({ elements, confirmParams, redirect: "if_required" })
        : await stripe.confirmPayment({ elements, confirmParams, redirect: "if_required" });
    if (confirmError) {
      fail(confirmError);
      return false;
    }
    onSuccess();
    return true;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;
    setIsProcessing(true);
    setError(null);
    if (!(await confirm())) setIsProcessing(false);
  }

  async function handleExpressConfirm(_event: StripeExpressCheckoutElementConfirmEvent) {
    if (!stripe || !elements) return;
    setIsProcessing(true);
    setError(null);
    const { error: submitError } = await elements.submit();
    if (submitError) {
      fail(submitError);
      setIsProcessing(false);
    } else if (!(await confirm())) {
      setIsProcessing(false);
    }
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
  onProcessingChange,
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
  /** True from the moment the buyer pays (card or wallet) until Stripe answers. */
  onProcessingChange?: (processing: boolean) => void;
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
        onProcessingChange={onProcessingChange}
      />
    </Elements>
  );
}

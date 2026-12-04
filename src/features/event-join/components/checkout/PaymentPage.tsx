"use client";

import type { StripeError, loadStripe } from "@stripe/stripe-js";
import type { StripePaymentSheet } from "~/lib/api/types";
import type { EventViewer } from "~/lib/app-api/types/events";
import { checkoutAmount, currencySymbol } from "~/lib/format/money";
import { LazyStripeCheckout } from "~/features/payments/components/LazyStripeCheckout";
import { Card } from "~/components/ui/Card";
import { EventSummaryCard, PriceRow } from "../parts";

/** The card form, where iOS presents its native PaymentSheet. */
export function PaymentPage({
  event,
  sheet,
  stripePromise,
  total,
  payLabel,
  returnUrl,
  onSuccess,
  onCancel,
  onConfirmError,
  onProcessingChange,
}: {
  event: EventViewer;
  sheet: StripePaymentSheet;
  stripePromise: ReturnType<typeof loadStripe>;
  total: number;
  payLabel: string;
  returnUrl: string;
  onSuccess: () => void;
  onCancel: () => void;
  onConfirmError: (error: StripeError) => boolean;
  onProcessingChange: (processing: boolean) => void;
}) {
  const symbol = currencySymbol(event.currency);
  return (
    <div className="flex flex-col gap-4">
      <EventSummaryCard event={event} showsPrice={false} />
      <Card padding="md">
        <PriceRow label="Total" value={checkoutAmount(total, symbol)} style="emphasized" />
      </Card>
      <LazyStripeCheckout
        stripePromise={stripePromise}
        clientSecret={sheet.clientSecret}
        returnUrl={returnUrl}
        totalAmount={total}
        currencySymbol={symbol}
        payLabel={payLabel}
        cancelLabel="Back"
        onSuccess={onSuccess}
        onCancel={onCancel}
        onConfirmError={onConfirmError}
        onProcessingChange={onProcessingChange}
      />
      <p className="text-center text-xs text-fg-faint">
        Secured by <span className="font-semibold text-fg-muted">Stripe</span>
      </p>
    </div>
  );
}

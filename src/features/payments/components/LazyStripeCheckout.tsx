"use client";

import type { loadStripe } from "@stripe/stripe-js";
import dynamic from "next/dynamic";
import type { StripePaymentSheet } from "~/lib/api/types";
import { Spinner } from "~/components/ui/Spinner";

/** The Stripe form, loaded only when someone actually pays. */
export const LazyStripeCheckout = dynamic(() => import("./StripeCheckout").then((m) => m.StripeCheckout), {
  ssr: false,
  loading: () => (
    <div className="flex justify-center py-10">
      <Spinner className="h-6 w-6" label="Loading payment form" />
    </div>
  ),
});

/** Stripe.js on the organizer's connected account, loaded only when needed. */
export function stripeFor(sheet: StripePaymentSheet): ReturnType<typeof loadStripe> {
  return import("@stripe/stripe-js").then(({ loadStripe }) =>
    loadStripe(sheet.publishableKey, { stripeAccount: sheet.ownerStripeAccountId }),
  );
}

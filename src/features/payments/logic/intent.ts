// Reading a Stripe client secret. Pure: safe in the browser and tests.

/** The PaymentIntent id inside a client secret (`pi_…_secret_…`), or null when it isn't one. */
export function paymentIntentIdFromSecret(clientSecret: string): string | null {
  const id = clientSecret.split("_secret_")[0];
  return id?.startsWith("pi_") ? id : null;
}

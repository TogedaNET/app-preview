// The 5-minute seat hold a ticket payment sheet takes (iOS EventTicketLimits.holdMinutes).

export const HOLD_MINUTES = 5;

/** The PaymentIntent id inside a client secret (`pi_…_secret_…`), or null when it isn't one. */
export function paymentIntentIdFromSecret(clientSecret: string): string | null {
  const id = clientSecret.split("_secret_")[0];
  return id?.startsWith("pi_") ? id : null;
}

/** The hold fetched at `requestedAt` has run out by `now` (EventTicketCheckout.pay). */
export function holdExpired(requestedAt: number, now: number): boolean {
  return now - requestedAt >= HOLD_MINUTES * 60 * 1000;
}

export const HOLD_EXPIRED_MESSAGE = "Your reservation expired. Please try again.";

// The 5-minute seat hold a ticket payment sheet takes (iOS EventTicketLimits.holdMinutes).

export const HOLD_MINUTES = 5;

/** The hold fetched at `requestedAt` has run out by `now` (EventTicketCheckout.pay). */
export function holdExpired(requestedAt: number, now: number): boolean {
  return now - requestedAt >= HOLD_MINUTES * 60 * 1000;
}

export const HOLD_EXPIRED_MESSAGE = "Your reservation expired. Please try again.";

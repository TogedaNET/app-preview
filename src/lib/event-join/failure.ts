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


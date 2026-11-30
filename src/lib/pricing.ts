// Pure price helpers — safe to import from client components (no server-only imports).

/** True when the event sells ticket types (multi-ticketing) rather than one flat price. */
export function isTicketed(event: { toPayment?: number | null }): boolean {
  return event.toPayment != null;
}

function formatAmount(amount: number): string {
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
}

/**
 * Price label for an event: "Free", a single price, or — for ticketed events — "£10 – £25"
 * (a range) / "£10" (all tickets the same price). `compact` gives "from £10" for tight spaces.
 */
export function formatPriceRange(
  payment: number | null | undefined,
  toPayment: number | null | undefined,
  symbol: string,
  compact = false,
): string {
  if (!payment || payment <= 0) return "Free";
  if (toPayment == null || toPayment <= payment) return `${symbol}${formatAmount(payment)}`;
  return compact
    ? `from ${symbol}${formatAmount(payment)}`
    : `${symbol}${formatAmount(payment)} – ${symbol}${formatAmount(toPayment)}`;
}

// Money text exactly as iOS writes it. Pure: safe in the browser, the routes and the tests.

/** Price labels and tags: "€20" for whole amounts, "€20.50" otherwise (iOS formatMoney). */
export function formatMoney(amount: number, symbol: string): string {
  return symbol + (amount % 1 === 0 ? amount.toFixed(0) : amount.toFixed(2));
}

/** Checkout amounts: "€ 12.50", a space and always two decimals (EventCheckoutPage.priceText). */
export function checkoutAmount(amount: number, symbol: string): string {
  return `${symbol} ${amount.toFixed(2)}`;
}

/** The event's currency symbol, "€" when the backend sends none (iOS `post.currency?.symbol ?? "€"`). */
export function currencySymbol(currency: { symbol?: string } | null | undefined): string {
  return currency?.symbol ?? "€";
}

const isWhole = (amount: number) => amount % 1 === 0;

/** "€20" or "€20.50". iOS hard-codes € here (TierCheckoutView.euro), whatever the tier's currency. */
export function euro(amount: number): string {
  return isWhole(amount) ? `€${amount.toFixed(0)}` : `€${amount.toFixed(2)}`;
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

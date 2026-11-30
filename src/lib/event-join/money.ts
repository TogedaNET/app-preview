// Money text for the event join sheet, exactly as iOS writes it. Pure: safe in the browser and tests.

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

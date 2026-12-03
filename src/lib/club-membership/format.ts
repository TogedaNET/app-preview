// Money and colours for club membership tiers, exactly as iOS formats them.
// Pure: no React, no server imports, so it runs in the browser, the routes and the tests.
import { euro } from "~/lib/format/money";

const isWhole = (amount: number) => amount % 1 === 0;

/** A tier row's price pill: "Free", "€10/mo" or "€9.50/mo" (ClubTierRowView.priceLabel). */
export function tierPriceLabel(monthlyPrice: number): string {
  if (monthlyPrice === 0) return "Free";
  return `${euro(monthlyPrice)}/mo`;
}

/** A price in its own currency, no decimals when whole (TierPriceChangeView.formatTierPrice). */
export function formatTierPrice(amount: number, currencyCode: string): string {
  const digits = isWhole(amount) ? 0 : 2;
  try {
    return new Intl.NumberFormat("en-GB", {
      style: "currency",
      currency: currencyCode,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(amount);
  } catch {
    return String(amount);
  }
}

/** The tier colours a club can pick (iOS TierColorOption). Nothing else ever reaches a style. */
export const TIER_COLOURS: readonly string[] = [
  "#D4AF37", // Gold
  "#A8A9AD", // Silver
  "#CD7F32", // Bronze
  "#34C759", // Sport / Health
  "#FF3B30", // Extreme
  "#32ADE6", // Social / Business
  "#FF9500", // Entertainment
  "#007AFF", // Tech / Education
  "#AF52DE", // Hobby
];

/** The tier's accent when it's one of the palette colours, else null (the row then stays neutral). */
export function tierAccent(colour: string | null | undefined): string | null {
  if (!colour) return null;
  const upper = colour.toUpperCase();
  return TIER_COLOURS.find((c) => c === upper) ?? null;
}

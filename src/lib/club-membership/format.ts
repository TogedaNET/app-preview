// Money, dates and colours for club membership tiers, exactly as iOS formats them.
// Pure: no React, no server imports, so it runs in the browser, the routes and the tests.
import type { BaseLocation } from "~/lib/api/types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const isWhole = (amount: number) => amount % 1 === 0;

/** "€20" or "€20.50". iOS hard-codes € here (TierCheckoutView.euro), whatever the tier's currency. */
export function euro(amount: number): string {
  return isWhole(amount) ? `€${amount.toFixed(0)}` : `€${amount.toFixed(2)}`;
}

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

/** "1 Dec 2026" in the viewer's time zone (iOS "d MMM yyyy"). English months, so never "Sept". */
export function formatLongDate(date: Date): string {
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** "1 Dec" (iOS "d MMM", the tier row badges). */
export function formatShortDate(date: Date): string {
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

/** A backend date-time, or null when it's missing or unreadable. */
export function parseDateTime(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * A backend calendar date ("2026-12-15") as local midnight of that day, like iOS
 * birthDayFromStringToDate, so the day never shifts with the time zone. Null when it isn't one.
 */
export function parseCalendarDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [, y, m, d] = match;
  const date = new Date(Number(y), Number(m) - 1, Number(d));
  return date.getMonth() === Number(m) - 1 ? date : null;
}

/** The price-change deadline as "15 Dec 2026", or the raw value when it can't be read (iOS). */
export function formatDeadline(value: string): string {
  const date = parseCalendarDate(value);
  return date ? formatLongDate(date) : value;
}

/** 999 → "999", 1500 → "1.5K", 2_000_000 → "2.0M" (iOS formatBigNumbers). */
export function formatBigNumbers(num: number): string {
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(1)}B`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return String(num);
}

/** "City, State, Country", skipping the state when it repeats the city (iOS locationCityAndCountry). */
export function locationCityAndCountry(
  location: Pick<BaseLocation, "name" | "city" | "state" | "country">,
): string {
  const parts: string[] = [];
  if (location.city) {
    parts.push(location.city);
    if (location.state && location.state !== location.city) parts.push(location.state);
  } else if (location.state) {
    parts.push(location.state);
  }
  if (location.country) parts.push(location.country);
  const joined = parts.join(", ");
  return joined === "" ? location.name : joined;
}

/** Cuts text to maxLength characters plus "..." (iOS truncatedText). */
export function truncatedText(text: string, maxLength: number): string {
  return text.length > maxLength ? `${text.slice(0, maxLength)}...` : text;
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

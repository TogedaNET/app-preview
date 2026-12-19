// Text as iOS writes it. Pure: safe in the browser, the routes and the tests.
import type { BaseLocation } from "~/lib/api/types";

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

/** "VIP", "VIP and Standard", "A, B and C" (ListFormatter, en). */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/**
 * iOS `trimAndLimitWhitespace` (`StringHelpers.swift:147-165`): leading and trailing whitespace and
 * newlines removed, then runs of four or more newlines collapsed to three. Whitespace-only text
 * comes back empty.
 *
 * Search sends every query through it (ticket 2.6). The newline clause can never fire on a
 * single-line input, but the helper is iOS's and is shared with the multi-line fields, so it is
 * ported whole rather than reduced to a `trim()` here and re-expanded later.
 */
export function trimAndLimitWhitespace(text: string): string {
  const trimmed = text.trim();
  if (trimmed === "") return "";
  return trimmed.replace(/\n{4,}/g, "\n\n\n");
}

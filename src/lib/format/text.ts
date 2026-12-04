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

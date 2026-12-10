// Numbers as iOS writes them. Pure: safe in the browser, the routes and the tests.

/** 999 → "999", 1500 → "1.5K", 2_000_000 → "2.0M" (iOS formatBigNumbers). */
export function formatBigNumbers(num: number): string {
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(1)}B`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return String(num);
}

/**
 * A height as the profile writes it: "180 cm (5' 10\")" (iOS `convertCmToFeetAndInches`,
 * `Helpers/StringHelpers.swift:109-117`: whole feet and whole remaining inches, truncated).
 */
export function heightLabel(cm: number): string {
  const totalInches = cm / 2.54;
  return `${cm} cm (${Math.trunc(totalInches / 12)}' ${Math.trunc(totalInches % 12)}")`;
}

// A join request's expiry label and the entry rows' captions (SPEC rules 28, and
// `UserRequestTab.swift` / `UserWaitingTab.swift`). Pure.
import type { PersonRowData } from "~/lib/app-api/types/events";

/**
 * "3 days left" (`UserRequestComponent.swift:178-193`): whole days between now and the expiry,
 * which the backend sends as seconds since 1970. A date that has passed reads "0 days left".
 *
 * iOS asks `Calendar.dateComponents([.day], from: now, to: target)`, which truncates towards zero,
 * so 47 hours is "1 day". `now` is a parameter rather than `Date.now()` so the label can be tested.
 */
export function daysLeftLabel(expirationSeconds: number, now: number): string {
  const days = Math.trunc((expirationSeconds * 1000 - now) / 86_400_000);
  return days <= 0 ? "0 days left" : `${days} days left`;
}

/**
 * The caption under an entry row: the one person waiting, or the first of several
 * (`UserRequestTab.swift:57-67`). `single` and `others` are that row's own wording — iOS says
 * "is waiting approval" for requests and "is waiting ..." for the waitlist.
 */
export function entryRowCaption(
  people: readonly PersonRowData[],
  wording: { single: (name: string) => string; others: (name: string) => string },
): string | null {
  const first = people[0];
  if (!first) return null;
  const name = `${first.firstName} ${first.lastName}`;
  return people.length === 1 ? wording.single(name) : wording.others(name);
}

export const REQUESTS_ENTRY = {
  title: "View Join Requests.",
  single: (name: string) => `${name} is waiting approval`,
  others: (name: string) => `${name} & others`,
} as const;

export const WAITLIST_ENTRY = {
  title: "View Waiting List.",
  // iOS's three dots, verbatim (`UserWaitingTab.swift:62`).
  single: (name: string) => `${name} is waiting ...`,
  others: (name: string) => `${name} & others`,
} as const;

// The occupation suggestion list. Pure: no React.
//
// Shared by onboarding's step 5 (ticket 1.5) and Edit Profile (ticket 1.8) through
// `components/entity/OccupationField`, which is why it sits in lib/ rather than in either slice.
//
// iOS filters the 152 bundled occupations on what has been typed and hides the list once the text
// is exactly one of them (`RegistrationOccupationView.swift:20-38`, `:82`). Free text outside the
// list is accepted: the only checks are "not empty" and "at most 50 characters" (`:130`).

import { OCCUPATIONS } from "~/lib/catalog/occupations";

/** A case-insensitive substring match. An empty field offers the whole list, as iOS does. */
export function filteredOccupations(query: string): readonly string[] {
  if (query.length === 0) return OCCUPATIONS;
  const needle = query.toLocaleLowerCase();
  return OCCUPATIONS.filter((o) => o.toLocaleLowerCase().includes(needle));
}

/** The text is exactly one of the suggestions, so there is nothing left to suggest (`:30-38`). */
export function isExactOccupation(query: string): boolean {
  return query.length > 0 && OCCUPATIONS.includes(query);
}

/** Whether the list is worth drawing at all: iOS's `!hasSelected && filteredOccupations.count > 0`. */
export function showsOccupationList(query: string): boolean {
  return !isExactOccupation(query) && filteredOccupations(query).length > 0;
}

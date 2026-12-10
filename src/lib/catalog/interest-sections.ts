// The interest catalogue's six sections and its search. Pure: no React.
//
// Shared by onboarding's step 7 (ticket 1.5) and the Edit Profile screen (ticket 1.8) through
// `components/entity/InterestsPicker`, which is why it sits in lib/ rather than in either slice.
//
// The nine bundled lists are shown as six sections, four of them two lists joined
// (`RegistartionInterestsView.swift:56-113`). A section whose lists are both empty after a search
// is left out, heading and all (`:56`, `:66`, …).

import {
  BUSINESS_INTERESTS,
  type CatalogInterest,
  EDUCATION_INTERESTS,
  ENTERTAINMENT_INTERESTS,
  EXTREME_INTERESTS,
  HEALTH_INTERESTS,
  HOBBY_INTERESTS,
  SOCIAL_INTERESTS,
  SPORT_INTERESTS,
  TECHNOLOGIES_INTERESTS,
} from "~/lib/catalog/interests";
import { MAX_INTERESTS } from "~/lib/validation/profile";

export type InterestSection = { title: string; interests: CatalogInterest[] };

/** The six sections, in iOS's order and no other (Rule 26). */
const SECTIONS: ReadonlyArray<{ title: string; lists: ReadonlyArray<readonly CatalogInterest[]> }> = [
  { title: "Sport & Health", lists: [SPORT_INTERESTS, HEALTH_INTERESTS] },
  { title: "Social & Business", lists: [SOCIAL_INTERESTS, BUSINESS_INTERESTS] },
  { title: "Entertainment", lists: [ENTERTAINMENT_INTERESTS] },
  { title: "Technology & Education", lists: [TECHNOLOGIES_INTERESTS, EDUCATION_INTERESTS] },
  { title: "Hobby", lists: [HOBBY_INTERESTS] },
  { title: "Extreme", lists: [EXTREME_INTERESTS] },
];

/**
 * The sections to draw for a search box holding `query`: every list filtered on the name, a
 * case-insensitive substring match, and the empty sections dropped. An empty query restores all of
 * them (`:159-198`).
 */
export function interestSections(query: string): InterestSection[] {
  const needle = query.trim().toLocaleLowerCase();
  const sections = SECTIONS.map(({ title, lists }) => ({
    title,
    interests: lists.flatMap((list) =>
      needle ? list.filter((i) => i.name.toLocaleLowerCase().includes(needle)) : [...list],
    ),
  }));
  return sections.filter((section) => section.interests.length > 0);
}

/**
 * Selecting and deselecting, both matched on the **name** — an interest's identity on iOS
 * (`:241-246`). Past the cap the tap is ignored rather than refused (Rule 23), so the count can
 * never exceed 20 and iOS's ">20" warning is unreachable.
 */
export function toggleInterest(
  selected: CatalogInterest[],
  interest: CatalogInterest,
): CatalogInterest[] {
  if (selected.some((i) => i.name === interest.name)) {
    return selected.filter((i) => i.name !== interest.name);
  }
  return selected.length < MAX_INTERESTS ? [...selected, interest] : selected;
}

export const isSelected = (selected: CatalogInterest[], interest: CatalogInterest): boolean =>
  selected.some((i) => i.name === interest.name);

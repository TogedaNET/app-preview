// The four "About Me" option lists, ported verbatim from iOS `Constants/GeneralData.swift`
// (iOS b22554b), order included. Each is single-choice, and choosing the chosen one clears it.
//
// A list, not a constraint: the backend types every one of these as a free string, and iOS only ever
// offers these values. The route bounds the length; it does not demand membership, because a value
// the app adds tomorrow must not become unsavable on the web.

/** `education` — iOS's five levels. */
export const EDUCATION_LEVELS: readonly string[] = [
  "Bachelor degree",
  "Master degree",
  "PhD",
  "At Uni",
  "High school",
];

/** `workout` — how often. */
export const WORKOUT_FREQUENCIES: readonly string[] = ["Everyday", "Most days", "Often", "Sometimes", "Never"];

/** `relationshipStatus` — iOS offers exactly three. */
export const RELATIONSHIP_STATUSES: readonly string[] = ["Single", "In a relationship", "Married"];

/** `personalityType` — the sixteen Myers-Briggs codes, in iOS's order. */
export const PERSONALITY_TYPES: readonly string[] = [
  "ISTJ", "ISFJ", "INFJ", "INTJ",
  "ISTP", "ISFP", "INFP", "INTP",
  "ESTP", "ESFP", "ENFP", "ENTP",
  "ESTJ", "ESFJ", "ENFJ", "ENTJ",
];

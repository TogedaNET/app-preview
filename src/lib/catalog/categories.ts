// The nine event and club categories, ported verbatim from iOS `Models/Interests.swift:21-33`
// (iOS b22554b).
//
// They sit beside the interests and occupations for the same reason: the feed's filters (2.3),
// create-event and the club editor all need the same nine, and the lowercased name is what the
// backend's `categories` query takes — so these strings are part of the API contract. Never
// "tidy" one, and never reorder them: the filter sheet lists them in this order, as iOS does.

/** One category: the name people see, and the emoji iOS draws before it. */
export type CatalogCategory = { name: string; icon: string };

export const CATEGORIES: readonly CatalogCategory[] = [
  { name: "Sport", icon: "🏃‍♂️" },
  { name: "Health", icon: "🌱" },
  { name: "Extreme", icon: "🔥" },
  { name: "Social", icon: "👥" },
  { name: "Business", icon: "🧑‍💼" },
  { name: "Entertainment", icon: "🎉" },
  { name: "Technologies", icon: "🚀" },
  { name: "Education", icon: "👨‍🎓" },
  { name: "Hobby", icon: "✨" },
];

/**
 * The same nine lowercased — what `getAllPosts` and `getAllClubs` take as `categories`, and the
 * allowlist `lib/app-api/schemas/feed.ts` checks a request against. Spelled out rather than mapped
 * from `CATEGORIES`, because `z.enum` needs the literal strings; `categories.test.ts` keeps the two
 * lists in step.
 */
export const CATEGORY_QUERY_NAMES = [
  "sport",
  "health",
  "extreme",
  "social",
  "business",
  "entertainment",
  "technologies",
  "education",
  "hobby",
] as const;

export type CategoryQueryName = (typeof CATEGORY_QUERY_NAMES)[number];

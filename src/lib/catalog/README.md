# `src/lib/catalog`

The lists iOS bundles with the app, ported verbatim and generated from the Swift source rather than
typed by hand:

- `interests.ts` — 129 interests in nine category lists (`Models/Interests.swift`). Onboarding step 7
  pairs them into six sections; the `category` string is stored by `addBasicInfo`, so it is part of
  the API contract and must never be "tidied".
- `categories.ts` — the nine event and club categories (`Models/Interests.swift:21-33`). The
  lowercased name is what `getAllPosts` and `getAllClubs` take as `categories`, so it is part of the
  API contract too; `CATEGORY_QUERY_NAMES` spells the nine out for `z.enum`, and a test keeps the
  two lists in step.
- `occupations.ts` — 152 occupation suggestions (`Constants/GeneralData.swift`). A suggestion list,
  never a constraint: any text of 50 characters or fewer is accepted.

They sit in `lib/` and not in one feature because several places need the same copy: onboarding
(1.5), edit profile (1.8), the feed's filters (2.3) and create-event (Stage 3). Pure data, no
imports — the precedent is `lib/config/off-platform-links.ts` (ticket 0.9).

To refresh one after iOS changes its list, regenerate it from the Swift file; don't edit it by hand.

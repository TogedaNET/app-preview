# `club-membership`

Club join sheet, membership tiers, the tier manager (switch, cancel, resume, past due), price change, My Memberships.

- **Routes:** `/club/[clubId]/tiers/[tierId]/subscribe`, `/accept-price-change`, `/settings/memberships`
- **iOS:** `Core/Home/View/JoinClubSheets/*`, `ClubJoinModel.swift`, `ClubTiersListView`, `TierCheckoutView`, `SwitchTimingView`, `TierPriceChangeView`, `MyMembershipsView`
- **Tickets:** 4.3 (the delta, and My Memberships) (`docs/web-app/ROADMAP.md`)
- **Code:**
  - `components/`: the provider (the viewer's status on the query cache), `ClubActions`, `MembershipSection`, the sheet (`MembershipSheet` composes, `MembershipPages` switches pages) and its steps, `TierCapsule`, `MembershipsList` (`/settings/memberships`)
  - `hooks/`: `useMembershipFlow` (the sheet's shared state, the membership read, polls), `useMembershipOpening`, `useMembershipFinish`, `useClubJoinActions`, `useManagerActions`, `useMyMemberships`
  - `logic/`: `checkout`, `entry`, `gate`, `manager`, `memberships`, `subscription`, `tiers-page`, `tier-format`, `public-tiers`, `sheet-model`, each with tests
  - `server/`: `getClubStatus` (the `/status` route and the club page's prefetch)

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

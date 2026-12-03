# `club-membership`

Club join sheet, membership tiers, the tier manager (switch, cancel, resume, past due), price change, My Memberships.

- **Routes:** `/club/[clubId]/tiers/[tierId]/subscribe`, `/accept-price-change`, `/settings/memberships`
- **iOS:** `Core/Home/View/JoinClubSheets/*`, `ClubJoinModel.swift`, `ClubTiersListView`, `TierCheckoutView`, `SwitchTimingView`, `TierPriceChangeView`, `MyMembershipsView`
- **Tickets:** 4.3 (delta) (`docs/web-app/ROADMAP.md`)
- **Code today (moves here in 0.1):** `src/app/components/membership/*`, `src/app/club/ClubMembershipProvider.tsx`, `MembershipSection.tsx`, `src/lib/club-membership/*` (with tests), `src/app/in-app/club/[clubId]/tiers/*`

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders) · `schemas.ts` (zod). Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

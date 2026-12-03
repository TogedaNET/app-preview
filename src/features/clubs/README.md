# `clubs`

The club page (public and signed-in), members, join requests, admins, member tiers, club events.

- **Routes:** `/club/[clubId]`, `/members`, `/requests`, `/events`; `/in-app/club`
- **iOS:** `Core/Club/View/ClubView.swift`, `MainClubView`, `ClubMembersListView`, `ClubJoinRequestsView`, `AllClubEventsView`, `ViewModel/ClubViewModel.swift`
- **Tickets:** 4.1, 4.2, 4.4 (`docs/web-app/ROADMAP.md`)
- **Code today (moves here in 0.1):** `src/app/club/page.tsx`, `ClubActions.tsx`, `src/app/in-app/club/page.tsx`

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders) · `schemas.ts` (zod). Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

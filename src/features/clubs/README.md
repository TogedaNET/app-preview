# `clubs`

The club page (public and signed-in), members, join requests, admins, member tiers, club events.

- **Routes:** `/club/[clubId]`, `/members`, `/requests`, `/events`; `/in-app/club`
- **iOS:** `Core/Club/View/ClubView.swift`, `MainClubView`, `ClubMembersListView`, `ClubJoinRequestsView`, `AllClubEventsView`, `ViewModel/ClubViewModel.swift`
- **Tickets:** 4.1, 4.2, 4.4 (`docs/web-app/ROADMAP.md`)
- **Code:** `logic/rows.ts` (the pure rules); `components/ClubInfoRows.tsx`, `ClubMembersSection.tsx`, `ClubEventsSection.tsx`, `ClubEventsList.tsx`, `ClubTopBarActions.tsx`, `ClubPageSkeleton.tsx`; `hooks/useClubEvents.ts`; `server/getClubPage.ts`. The page is `src/app/(main)/club/[clubId]/page.tsx`; `/in-app/club?id=` and the two tier links render it in place and `/club?id=` redirects to it (`next.config.js`).

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

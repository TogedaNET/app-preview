# `events`

The event page (public and signed-in), info rows, participant lists, join requests, waitlist, host tools and check-in.

- **Routes:** `/event/[eventId]`, `/participants`, `/requests`, `/waitlist`; `/in-app/event`
- **iOS:** `Core/EventView/View/EventView.swift`, `Components/AllEventTabsView.swift`, `UsersListView`, `UserJoinRequestsView`, `UserWaitingListView`, `ViewModel/EventViewModel.swift`
- **Tickets:** 3.1, 3.3, 3.5 (`docs/web-app/ROADMAP.md`)
- **Code:** `components/EventDetailCard.tsx`, `EventParticipantsCard.tsx`, `ClubEventCard.tsx`; `server/getEventPage.ts`. The page is `src/app/(main)/event/[eventId]/page.tsx`; `/in-app/event?id=` renders it in place and `/event?id=` redirects to it (`next.config.js`).

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

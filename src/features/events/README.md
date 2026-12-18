# `events`

The event page (public and signed-in), info rows, participant lists, join requests, waitlist, host tools and check-in.

- **Routes:** `/event/[eventId]`, `/participants`, `/requests`, `/waitlist`; `/in-app/event`
- **iOS:** `Core/EventView/View/EventView.swift`, `Components/AllEventTabsView.swift`, `UsersListView`, `UserJoinRequestsView`, `UserWaitingListView`, `ViewModel/EventViewModel.swift`
- **Tickets:** 3.1, 3.3, 3.5 (`docs/web-app/ROADMAP.md`)
- **Code:** `components/EventInfoRows.tsx` (the rows of iOS's `AllEventTabsView`), `EventCheckInRow.tsx`, `EventTopBarActions.tsx`, `HiddenEventCover.tsx`, `EventPageSkeleton.tsx`, `ClubEventCard.tsx`; `logic/rows.ts` (what each row says); `server/getEventPage.ts`. The page is `src/app/(main)/event/[eventId]/page.tsx`; `/in-app/event?id=` renders it in place and `/event?id=` redirects to it (`next.config.js`).
- **The people screens (3.3):** `components/people/` (the participants screen, its row, menu, tickets sheet, dialogs, the entry rows and the two other lists), `hooks/usePeopleLists.ts` and the two action hooks, `logic/participant-*.ts` + `no-show.ts` + `join-request.ts` + `waitlist.ts` (every ported rule, each with tests), and `server/people.ts` (the one event read the three routes and pages share). The pages are `/event/[eventId]/{participants,requests,waitlist}`, the routes `/api/events/[eventId]/{participants,requests,waitlist,no-shows}` and the per-person ones under them. **`getEventParticipantsWaitingList` on iOS returns join requests, not the waitlist**: `/requests` is `getJoinRequestParticipants`, `/waitlist` is `getWaitRequestParticipants`.

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

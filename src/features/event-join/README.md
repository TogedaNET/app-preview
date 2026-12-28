# `event-join`

The event join sheet (join, request, waitlist, tickets, checkout, leave, cancel, confirm arrival, host start/stop/delete) and the welcome sheet.

- **iOS:** `Core/Home/View/JoinEventSheets/*` (`EventJoinRules.swift` is the pure rules file), `JoinEventWelcomeView`
- **Tickets:** 3.2 (delta) (`docs/web-app/ROADMAP.md`)
- **Code:**
  - `components/`: the provider (the viewer's status on the query cache), the sheet (`EventJoinSheet` composes, `EventSheetPages` switches pages), its `pages/` and `checkout/`, the welcome sheet, the button
  - `hooks/`: `useEventSheetFlow` (the sheet's shared state and outcomes), `useSeatHold`, `useEventPayment`, `useEventActions`, `useTicketCheckout` (quotes in the cache), `prepare.ts` (the reads before the sheet opens), `arrival-check.ts`
  - `logic/`: `rules`, `plan`, `arrival`, `viewer`, `dates`, `tickets-error`, each with tests
  - `server/`: `getEventStatus` (the `/status` route and the event page's prefetch)
- **Shared building blocks it uses:** the paging sheet pieces in `components/ui` (`Sheet`, `PageHeader`, `NoticeList`); `parts.tsx` maps the join notices onto `NoticeList`; `~/hooks/useLocationDenied` for the check-in notice; `~/features/tickets/logic` for `isTicketed`, the hold and the sale deadline

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

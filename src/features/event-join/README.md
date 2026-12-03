# `event-join`

The event join sheet (join, request, waitlist, tickets, checkout, leave, cancel, confirm arrival, host start/stop/delete) and the welcome sheet.

- **iOS:** `Core/Home/View/JoinEventSheets/*` (`EventJoinRules.swift` is the pure rules file), `JoinEventWelcomeView`
- **Tickets:** 3.2 (delta) (`docs/web-app/ROADMAP.md`)
- **Code:** `components/` (the sheet, its `pages/` and `checkout/`, the welcome sheet, the button and provider), `hooks/` (`prepare.ts`, `useTicketCheckout.ts`), `logic/` (`rules`, `plan`, `arrival`, `viewer`, `dates`, each with tests).
- **Shared building blocks it uses:** the paging sheet pieces in `components/ui` (`Sheet`, `PageHeader`, `NoticeList`); `parts.tsx` maps the join notices onto `NoticeList`

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

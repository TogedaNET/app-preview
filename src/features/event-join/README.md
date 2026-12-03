# `event-join`

The event join sheet (join, request, waitlist, tickets, checkout, leave, cancel, confirm arrival, host start/stop/delete) and the welcome sheet.

- **iOS:** `Core/Home/View/JoinEventSheets/*` (`EventJoinRules.swift` is the pure rules file), `JoinEventWelcomeView`
- **Tickets:** 3.2 (delta) (`docs/web-app/ROADMAP.md`)
- **Code today (moves here in 0.1):** `src/app/components/event-join/*`, `src/lib/event-join/*` (with tests)
- **Shared building blocks it owns:** the paging sheet pieces (`CTABar`, `PageHeader`, `NoticeList`); they move to `components/ui` when a second flow needs them

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders) · `schemas.ts` (zod). Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

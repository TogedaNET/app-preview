# `sharing`

Share sheet (copy the `/in-app` link, Web Share, share into chats). The Get-the-app banner and `StoreModal` are shared UI in `src/components/app-store/`.

- **iOS:** `Components/SharePost/ShareView.swift`, `Helpers/StringHelpers.swift` (`createURLLink`)
- **Tickets:** 0.7, 2.4, 7.7 (`docs/web-app/ROADMAP.md`)
- **Code (from 1.7):** `components/ShareSheet.tsx` — the link, Copy link ("Copied" for 1.5 s) and
  the device's own share sheet where `navigator.share` exists. Every link comes from `shareUrl()`
  (`src/lib/links/urls.ts`). Sharing into a Togeda chat is 7.7's. `StoreModal` and `AppRedirect`
  live in `src/components/app-store/`, because shared components open them.
- **Code (from 2.4):**
  - `components/ShareButton.tsx` — the round share button in the event and club pages' top bars.
    `kind` picks the label and the link ("Share event", "Share club", "Share profile"). Ticket 3.1
    folds it into the event page's ⋯ menu (Share, Report, Hide).
  - `components/CalendarRows.tsx` — the two ways to save an event: Google Calendar's own form, and
    an `.ics` file (iOS's EventKit sheet has no web equivalent). Nothing renders without a start
    date, as on iOS. Used by the event page and by the welcome sheet after a join.
  - `components/AddToCalendar.tsx` — the event page's "Add to calendar" button and its
    "Select Calendar" sheet. iOS makes the whole date row the button; the web labels it.
  - `logic/calendar.ts` — `toCalendarEvent` (the location follows the reveal rule: the venue's name
    only when the viewer may see it, else "City, Country"), `hasCalendarEntry` and `icsFileName`.
    The URL and `.ics` writers themselves are `src/lib/links/calendar.ts`.
  - Instagram stories ("Add as a story") are app-only and left out.
- **Shared building blocks it owns:** `ShareSheet`, `ShareButton`, `CalendarRows`

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

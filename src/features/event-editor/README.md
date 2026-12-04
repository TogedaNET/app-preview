# `event-editor`

Create and edit an event, drafts, recreate from an ended event.

- **Routes:** `/create/event`, `/event/[eventId]/edit`
- **iOS:** `Core/CreateEventView/*`, `CreateEventViewModel.swift`, `EditEventView/*`, `Components/CreateEventClubWrapper/*` (`CreateDraftStore.swift`)
- **iOS tests to port:** `TravelModeTests`
- **Tickets:** 5.4, 5.7, 5.9 (`docs/web-app/ROADMAP.md`)
- **Uses:** `media`, `places`, `links` (`DescriptionEditor`), `tickets`, `profile` (`CategoryPicker`)

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

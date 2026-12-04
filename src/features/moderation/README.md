# `moderation`

Remove and ban for events and clubs, banned lists with unban, the removed notice.

- **Routes:** `/event/[eventId]/bans`, `/club/[clubId]/bans`
- **iOS:** `Core/Bans/*` (`BannedUsersView`, `BannedUsersViewModel`, `RemovedNotice`)
- **Tickets:** 3.4 (`docs/web-app/ROADMAP.md`)
- **Shared building blocks it owns:** `BannedList`, `RemovedNotice`

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

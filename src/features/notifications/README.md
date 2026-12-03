# `notifications`

The notification list with typed rows that route to their target, mark all as read, the unread badge.

- **Routes:** `/notifications`
- **iOS:** `Core/NotificationView/*` (rows), `Managers/WebSocketManager.swift` (notification list and count)
- **Tickets:** 6.2 (`docs/web-app/ROADMAP.md`)

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

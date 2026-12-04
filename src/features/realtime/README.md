# `realtime`

The STOMP socket: token handoff, the 11 subscriptions, events → TanStack Query cache, sending chat messages, reconnect and catch-up, live unread counts. The one place the browser talks to the backend (CLAUDE.md rule 1 exception).

- **Routes:** `/api/realtime/token`
- **iOS:** `Managers/WebSocketManager.swift`
- **Tickets:** 7.1 (`docs/web-app/ROADMAP.md`)

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

# `chat`

Inbox, chat room, composer, images and albums, pins, polls, share requests, new message and group chats, group settings.

- **Routes:** `/messages`, `/messages/archived`, `/messages/new`, `/messages/new-group`, `/messages/[chatId]`, `/info`, `/edit`
- **iOS:** `Core/MessengerView/*` (skip `ChatView2`, `MessageInputView2`, `MessageReadView`), `CoreData/DraftManager.swift`
- **iOS tests to port:** `ChatImageSendTests`
- **Tickets:** 7.2 – 7.8 (`docs/web-app/ROADMAP.md`)

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

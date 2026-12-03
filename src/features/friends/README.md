# `friends`

Friends lists (all, mutual, search), friend requests, add, cancel, accept, deny, remove.

- **Routes:** `/user/[userId]/friends`, `/profile/friend-requests`
- **iOS:** `FriendsListView`, `FriendsRequestsView`, `ProfileViewModel`
- **Tickets:** 6.1 (`docs/web-app/ROADMAP.md`)

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

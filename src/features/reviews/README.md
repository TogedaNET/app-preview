# `reviews`

The rating flow after an event (stars, comment, like participants) and a user's reviews.

- **Routes:** `/event/[eventId]/review`, `/user/[userId]/reviews`
- **iOS:** `Core/NotificationView/View/Rating/*`, `RatingViewModel.swift`, `ReviewProfileView`
- **Tickets:** 3.6 (`docs/web-app/ROADMAP.md`)

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

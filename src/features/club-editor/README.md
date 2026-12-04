# `club-editor`

Create and edit a club, permissions, and the membership tier editor (with the emoji picker).

- **Routes:** `/create/club`, `/club/[clubId]/edit`
- **iOS:** `Core/CreateClub/*` (`CreateMembershipTierView`), `Core/Club/View/Settings/EditClub*`, `Components/EmojiPicker/*`
- **Tickets:** 5.6, 5.8, 5.9 (`docs/web-app/ROADMAP.md`)
- **Uses:** `media`, `places`, `links`, `wallet` (Stripe readiness)

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

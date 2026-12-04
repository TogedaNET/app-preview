# `settings`

Settings menu, change password, privacy, blocked users, saved events, delete account, legal and contact links.

- **Routes:** `/settings`, `/settings/password`, `/settings/privacy`, `/settings/blocked`, `/settings/saved`, `/settings/delete-account`
- **iOS:** `Core/ProfileView/View/Settings/*`, `UserSettingsView.swift`
- **Tickets:** 1.10 (`docs/web-app/ROADMAP.md`)
- **Code:** `components/LogOutButton.tsx` (0.7: the Settings page's Log out row; the rest of the page is an in-the-app state until 1.10)

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

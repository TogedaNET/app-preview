# `profile`

Your profile tab, other people's profiles, edit profile, badges and the badge task, and profile lists (events, clubs).

- **Routes:** `/profile`, `/profile/edit`, `/user/[userId]`, `/user/[userId]/events`, `/user/[userId]/clubs`; `/in-app/user`
- **iOS:** `Core/ProfileView/View/ProfileView.swift`, `UserProfileView.swift`, `Tabs/*`, `EditProfileView/*`, `ProfileViewModel.swift`
- **Tickets:** 1.7, 1.8, 1.9 (`docs/web-app/ROADMAP.md`)
- **Shared building blocks it owns:** `CategoryPicker` (interests)

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

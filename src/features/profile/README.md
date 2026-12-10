# `profile`

Your profile tab, other people's profiles, edit profile, badges and the badge task, and profile lists (events, clubs).

- **Routes:** `/profile`, `/profile/edit`, `/user/[userId]`, `/user/[userId]/events`, `/user/[userId]/clubs`; `/in-app/user`
- **iOS:** `Core/ProfileView/View/ProfileView.swift`, `UserProfileView.swift`, `Tabs/*`, `EditProfileView/*`, `ProfileViewModel.swift`
- **Tickets:** 1.7, 1.8, 1.9 (`docs/web-app/ROADMAP.md`)
- **Shared building blocks it owns:** `CategoryPicker` (interests)
- **Code (1.7, your own profile):**
  - `components/`: `MyProfile` (the screen and its five reads), `ProfileMenu` (the top bar's gear),
    `ProfileHeader`, `ProfileStats`, `RoleSeal`, `AboutCard`, `BadgeSheet`, `BadgeTaskCard`,
    `ProfileStrip`, `ProfileSkeleton`
  - `logic/`: `badge-task` (which task is shown, and the badge supply), `about` (the About chips),
    `socials` (the four handles as links), `cards` (a backend event or club shaped down to a card)
  - its reads are `/api/users/me` and `/api/users/me/{stats,badges,events,clubs}`, as
    `meQuery`, `meStatsQuery`, `meBadgesQuery`, `meEventsQuery` and `meClubsQuery`
    (`src/lib/query/users.ts`)
  - 1.8 (edit profile) and 1.9 (other people's profiles) reuse all of `logic/` and every component
    except `MyProfile`, `ProfileMenu` and `ProfileStats`'s own destinations

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

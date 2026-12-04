# `onboarding`

Profile completion after sign-up: name, birth date, gender, city, occupation, photos, interests, referral code → `addBasicInfo`.

- **Routes:** `/onboarding`
- **iOS:** `Authentication/Registartion/Registration*View.swift`, `RegistrationViewModel.swift`, `Helpers/Checkers.swift`
- **Tickets:** 1.5 (`docs/web-app/ROADMAP.md`)
- **Uses:** `media`, `places`, `profile` (`CategoryPicker`)

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

# `search`

Search across events, people and clubs, with recent searches per segment.

- **Routes:** `/search` (desktop); an overlay from the Home top bar on phones
- **iOS:** `Core/Search/*`, `Core/Home/ViewModel/HomeViewModel.swift`, `RecentSearchesViewModel`
- **Tickets:** 2.6 (`docs/web-app/ROADMAP.md`)

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

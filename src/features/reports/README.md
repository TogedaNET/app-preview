# `reports`

Report sheets for events, clubs, users and messages (one engine, a reason tree per type), evidence photos, hide event.

- **iOS:** `Core/Report/View/*`, `ReportEvidenceViewModel`
- **Tickets:** 2.5 (`docs/web-app/ROADMAP.md`)
- **Shared building blocks it owns:** `ReportSheet`

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

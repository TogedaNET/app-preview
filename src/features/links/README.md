# `links`

Off-platform link rules (list from `/app/config`), the guarded rich text renderer, and the description editor with link labels.

- **iOS:** `Components/OffPlatformLinks/*`, `Helpers/LinkDetection.swift`, `LinkTextEditor`, `DescriptionView`
- **iOS tests to port:** `OffPlatformLink*Tests` (5 files), `LinkTextEditorTests`
- **Tickets:** 0.9, 5.3 (`docs/web-app/ROADMAP.md`)
- **Shared building blocks it owns:** `RichText` + `LinkGuard`, `DescriptionEditor`

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

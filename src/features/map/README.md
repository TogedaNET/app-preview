# `map`

The Map tab: clustered event pins, the tile cache, the preview carousel (phone) or side list (desktop), place search.

- **Routes:** `/map`
- **iOS:** `Core/MapView/*` (`MapViewModel`, `MapTileCache`, `EventMapPreview`)
- **Tickets:** 2.7 (`docs/web-app/ROADMAP.md`)

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

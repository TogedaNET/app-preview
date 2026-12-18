# `map`

The Map tab: clustered event pins, the tile cache, the preview carousel (phone) or side list (desktop), place search.

- **Routes:** `/map`
- **iOS:** `Core/MapView/*` (`MapViewModel`, `MapTileCache`, `EventMapPreview`)
- **Tickets:** 2.7 (`docs/web-app/ROADMAP.md`)

## The tile cache is not a query

`logic/tile-cache.ts` keeps the fetched tiles and the events in them outside TanStack Query, on
purpose. It has its own three-minute freshness, it evicts by *event* count rather than by query, it
deduplicates an event that two tiles both list, and it resumes a tile's paging where a cancelled
fetch stopped. None of that is expressible as query options, and it is the piece ticket 2.7 asks to
port from iOS (`MapTileCache.swift`). Everything else on the page — the profile city, the places —
goes through Query as usual.

Layout: `components/` · `hooks/` (the cache, the camera and the browser's position; no TanStack Query here, see above) · `logic/` (pure TS + `*.test.ts`). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

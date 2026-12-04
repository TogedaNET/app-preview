# `places`

Google Maps JS and Places loader, city search, place search, reverse geocode, and the map location picker with a centre pin.

- **iOS:** `Components/FeedLocation/LocationSearchSheet.swift`, `Components/LocationPicker/*`
- **Tickets:** 1.4, 5.2 (`docs/web-app/ROADMAP.md`)
- **Shared building blocks it owns:** `PlaceSearch`, `LocationPicker`, `loadGoogleMaps`

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

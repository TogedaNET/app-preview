# `places`

City and place search, reverse geocoding, and later the Google map and the map location picker with
a centre pin.

- **iOS:** `Components/FeedLocation/LocationSearchSheet.swift`, `LocationSearchViewModel.swift`,
  `FeedLocationStore.swift`, `Components/LocationPicker/*`
- **Tickets:** 1.4 (search, reverse geocoding), 2.7 (the map and its loader), 5.2 (the picker)
  (`docs/web-app/ROADMAP.md`). `FeedPlace` itself — `CityPlace`, `placeTitle`, `isSameCity`,
  `cityPlaceFromLocation` — is ported here; the store around it is `features/feed` (ticket 2.2).
- **Shared building blocks it owns:** `PlaceSearch`, and later `LocationPicker` and `loadGoogleMaps`

**The lookups run on our server.** The browser never calls Google: it calls
`/api/places/suggest`, `/api/places/resolve` and `/api/places/reverse`, which `server/google.ts`
answers with Google Places (New) and Geocoding, using `GOOGLE_MAPS_SERVER_KEY`. That key is
server-side only, so nobody can spend our Places budget with a key scraped from the page (ticket
1.4 reversed the 3 December decision that put these calls in the browser). Without the key the
routes answer 503 and the field says "Couldn't search right now". The routes' rate limits make
abuse expensive rather than impossible, so what actually caps the bill is a daily quota cap in
Google Cloud.

- `components/PlaceSearch.tsx`: the field, its suggestions, every state and the keyboard
  (`focusOnOpen` lets the sheet it sits in open with the field focused)
- `hooks/usePlaceSearch.ts`: the 300 ms debounce, the newest-answer-wins rule, the pick, the
  20-answer memory and the Google session token
- `logic/`: `place.ts` (titles, the same-city test, the backend mapping, the bias rectangle),
  `google.ts` (Google's JSON parsed and mapped), `search-cache.ts`, `search-status.ts` (iOS's copy)
- `server/google.ts`: `server-only`; the three Google calls, the key and the 6-second timeout

Layout: `components/` · `hooks/` · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only`).
Route input schemas live in `src/lib/app-api/schemas/places.ts`. See
`docs/web-app/ARCHITECTURE.md` §3 for the import rules.

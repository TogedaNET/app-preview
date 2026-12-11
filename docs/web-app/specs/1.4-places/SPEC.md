# Places (city and place search): iOS → web

iOS `b22554b` on `main` · web `fb71d01` on `web/1.4-places` (off `feature/web-app`) · 2026-12-07 · size **M**

ROADMAP ticket **1.4 · Places · `places`**. Neither repo has uncommitted changes in scope.
The iOS clone used here is `/Users/togedadev/Documents/TogedaTest3` (the docs and the skill name
`/Users/borislavl/Documents/SwiftUI/TogedaTest3`, which does not exist on this machine).
`ios-port/LOG.md` does not exist, so this is a first port, not a delta.

> ## Decision changed, 2026-12-07
> ARCHITECTURE §1 and the ROADMAP's 1.4 line (both 2026-12-03) put the city and place lookups in the
> browser, through Google Maps JS. **The owner reversed that:** the lookups run on our server, behind
> three rate-limited routes of ours, with a server-side key.
>
> **Why:** a `NEXT_PUBLIC_` key pays for billed Places requests and is protected only by an HTTP
> referrer restriction, which any non-browser client can forge — a scraped key is someone else's bill.
> Our own routes bound that with the repo's rate limiter, keep the key off the browser entirely, and
> need no referrer entry, so the dev port stops being a blocker.
>
> **What it does not change:** the browser still needs Google Maps JS to *render* a map, so ticket
> 2.7 (`map`) builds the loader and adds Google's hosts to the CSP then. This ticket renders no map.
> The ROADMAP's 1.4 line is updated in the same change as the code.

## Context

Every screen that asks "where?" needs a place. On iOS that is four screens: the registration city
step, Edit profile's city, the feed's location sheet and the map/venue picker. They share two
MapKit engines — `MKLocalSearchCompleter` for suggestions and `CLGeocoder` for naming a coordinate.

The web has one ad-hoc copy of this, inside the sign-in modal
(`src/features/auth/hooks/useCityAutocomplete.ts`): it injects the Google Maps script by hand, asks
for the browser's position **as the register screen opens** with no user action, and reverse-geocodes
it on `nominatim.openstreetmap.org` straight from the browser.

This ticket replaces that with one `places` slice: three server routes over Google's Places and
Geocoding web services, `PlaceSearch` in two modes (**cities** and **places**), reverse geocoding,
and the pure place logic with tests. It is a foundation ticket — 1.5, 1.8, 2.2, 2.6, 2.7 and 5.2 all
consume it — and it closes a privacy bug that is live today.

## iOS sources read

| File | What it decides |
|---|---|
| `TogedaTest3/Components/FeedLocation/LocationSearchViewModel.swift` | The whole city-search engine: suggestions, the 1,000 km bias, the city filter, pick resolution, English naming, cancellation, every error string |
| `TogedaTest3/Components/FeedLocation/LocationSearchSheet.swift` | The search UI and all of its states: searching, no match, failed, resolving, pick errors; submit picks the first suggestion |
| `TogedaTest3/Components/FeedLocation/FeedLocationStore.swift` | `FeedPlace` (city, country, lat, lon), its `title`, `isSameCity`, the English reverse lookup, and the mapping from the backend's `BaseLocation` |
| `TogedaTest3/Components/LocationPicker/ViewModel/LocationPickerViewModel.swift` | The registration/Edit-profile city search (`searchType: .cityWithCountry`): 0.5 s debounce, street-level filtering, `name = "City, Country"`, query normalisation; and `MapLocationPickerViewModel` (places mode, reverse geocode under the pin, 300 ms) |
| `TogedaTest3/Components/LocationPicker/View/LocationPicker.swift` | `CompletionRow` (bold match ranges) and `SearchRowButtonStyle` |
| `TogedaTest3/Authentication/Registartion/View/RegistrationLocationView.swift` | The register city step: copy, when Next is enabled, what the field shows after a pick |
| `TogedaTest3/Authentication/Registartion/ViewModel/RegistrationViewModel.swift` | How a picked place becomes the profile's `location` |
| `TogedaTest3/Core/ProfileView/Settings/EditProfileView/View/EditProfileLocationView.swift` | Edit profile's city step (same engine, no Next) |
| `TogedaTest3/Models/Location.swift` | `Place`: `name`, `street`, `city`, `state`, `country`, `addressCountry`, and the pin-vs-placemark coordinate rule |
| `TogedaTest3/Managers/LocationManager.swift` | GPS: `isLocationOff`, `requestCurrentLocation` (the bias source; **not** ported here) |
| `TogedaTest3/Components/FeedLocation/LocationOffSheet.swift` | The "Location is off" sheet and bubble — **ticket 2.2**, read only to fix this ticket's edge |
| `TogedaTest3/Core/MapView/ViewModel/MapViewModel.swift` | The map tab's place search (all result types) — **ticket 2.7** |
| `TogedaTest3/Helpers/LocationHelpers.swift` | Reverse geocoding helpers; most of the file is dead or commented out |

**Commits read in full** (`git show -s`):
- `0adbe3b` (2026-11-10) — the feed location picker: "city-only search biased to the user, naming
  places in English", the last five picks, the store, the filter card.
- `f8338fc` (2026-11-10) — working without location permission: the Location-is-off sheet, the
  profile city as a one-tap first row, and "test mapping the profile city to a feed place".
- `80277ed` (2026-10-09) — the single full-screen map picker: live completer search with bold
  matches, centre pin, address card with skeleton and zoom-in states.
- `542e76c` (2025-07-19) — "some fixes on location picker city and country / city with country, as
  well as making it english only".

**Unit tests used:** `UnitTests/FeedLocationStoreTests.swift` (3 of its 16 cases are place-level and
move here; the other 13 are the feed store, ticket 2.2).

**Decision memories:** none for places. `CLAUDE.md` § "Product rules shared with iOS" carries the one
product rule that matters here: **location is optional, and geolocation is asked for only after a
user action.**

**Backend tickets:** none. This ticket calls no Togeda endpoint (see § API contract).

## Glossary

| Term | Meaning |
|---|---|
| **suggestion** | One autocomplete row, before it is resolved: a place id and two lines of text, no coordinates. iOS `MKLocalSearchCompletion`; Google `AutocompleteSuggestion` |
| **place** | A resolved result with coordinates and address parts. iOS `Place`/`MKMapItem`; Google `Place` |
| **city place** | A place in **cities** mode: city, country, lat, lon. iOS `FeedPlace` |
| **venue place** | A place in **places** mode: a named spot with a street address |
| **cities mode** | Only cities and towns are offered. The feed, onboarding and profile use it |
| **places mode** | Any address or point of interest. Venue pickers and map search use it |
| **bias** | A region whose places rank first. It never excludes anything outside it |
| **resolve** | Turn a tapped suggestion into a place (a second, billed request) |
| **search session** | One person's typing plus the pick that ends it. Google bills it as one unit when both requests carry the same session token |

## Web-fit check

| Piece | Verdict | Web approach |
|---|---|---|
| `MKLocalSearchCompleter` suggestions | substitute | `GET /api/places/suggest` → Google Places **Autocomplete (New)**, server-side |
| `MKLocalSearch` pick resolution | substitute | `GET /api/places/resolve` → Google **Place Details (New)**, server-side |
| `CLGeocoder` reverse geocoding | substitute | `GET /api/places/reverse` → Google **Geocoding API**, server-side |
| City-only filtering (`MKAddressFilter(.locality)`) | port as is | `includedPrimaryTypes: ["(cities)"]`, plus the same defensive city check after resolving |
| 1,000 km bias around the user | adapt | A bias **rectangle** of the same size. Google caps a bias *circle* at 50 km, so a rectangle is the only shape that carries iOS's size |
| English names regardless of device language | adapt | `languageCode: "en"` on every request, instead of iOS's second reverse-geocode round trip |
| The search field, its states and copy | port as is | `PlaceSearch`, with iOS's strings verbatim |
| Suggestion rows with the typed part in bold | adapt | Computed from the query on the client, not from Google's byte offsets (rule 32) |
| Submit picks the first suggestion | port as is | Enter picks the highlighted row, or the first when none is highlighted |
| Cancel everything in flight on close | port as is | `AbortController` per request, aborted on a new query, on clear and on unmount |
| Loading Google Maps JS in the browser | **out of scope** | Nothing in this ticket renders a map. Ticket 2.7 builds `loadGoogleMaps` and adds Google's hosts to the CSP |
| Bias source: the user's GPS | **out of scope here** | iOS biases to the latest fix or the profile city. 1.4 takes an optional `bias` prop and passes none: Google then biases by the request's IP, which is **our server's** IP on this route (rule 8) |
| "Current location" row, recents, Clear, × | out of scope | Ticket 2.2 (`feed-location`), which owns the store and the sheet |
| "Location is off" bubble and sheet | out of scope | Ticket 2.2 |
| Centre pin, ripple, "Zoom in to pick a spot", Confirm Location | out of scope | Ticket 5.2 (`location-picker`) |
| Map rendering, clustering, tiles | out of scope | Ticket 2.7 (`map`) |
| The register screen's automatic geolocation + nominatim lookup | **removed** | iOS has no geolocation on its city step. The web's copy is a live privacy bug (`web-rules.md` § Known pre-existing issues) and is deleted, not replaced |
| Haptics on a pick (`sensoryFeedback`) | substitute | Nothing (ios-map § native-only) |
| `LocationHelpers.calculateDistance`, `getUserLocationCords`, `findLocationDetailsWithResult` | out of scope | Dead or broken on iOS (`findLocationDetailsWithResult` returns before its async callback runs). Not ported |

**No blockers in the code.** One **environment blocker** stops live lookups; see § Blocked on the
project owner.

## Behaviour

### `PlaceSearch` (the shared building block)

- **Entry points:** iOS: the register city step, Edit profile's city, the feed location sheet, the
  map picker's search bar. Web, in this ticket: **only** the register details screen's City field
  (`AuthModal`). Later tickets mount the same component.
- **Who sees what:** everyone, signed in or out. Nothing it shows depends on the viewer.
- **Walkthrough:**
  1. The field is empty and enabled. No request has been made.
  2. The person types. 300 ms after the last keystroke, one request goes to `/api/places/suggest`
     with the trimmed query, the mode, the bias (when the caller gave one) and the session token.
  3. Suggestions appear, newest answer only: up to five rows of a main line (the typed part in bold)
     and a secondary line.
  4. They pick a row with the mouse, Enter or Space. That row shows a spinner, every row stops
     responding, and `/api/places/resolve` answers the place.
  5. On success the caller is handed the place, the list closes, and the field shows the place's
     title. A new session token starts.
- **States:**

  | State | What the person sees |
  |---|---|
  | Idle (empty query) | Only the field. No request has been made |
  | Searching | A spinner and "Searching…" |
  | Results | The rows. The query's matched characters are bold |
  | No match | "No cities match “<query>”" / "No places match “<query>”" and "Check the spelling or try a nearby town." |
  | Search failed (our route answered 4xx/5xx, or the fetch threw) | "Couldn't search right now" and "Check your connection and try again." |
  | Rate-limited (429 from our own route) | The same search-failed state. A person typing normally cannot reach it |
  | Places unavailable (no server key, or Google's API not enabled) | The same search-failed state. Today the field silently does nothing instead |
  | Resolving a pick | A spinner on that row; all rows disabled |
  | Pick found nothing (404 `NOT_FOUND`) | "Couldn't open that place. Please try again." above the list |
  | Pick is not a city (422 `NOT_A_CITY`, cities mode) | "Choose a city or town." above the list |
  | Picked | The field shows the title; the list is gone; the caller has the place |
  | Cleared (×) | Back to idle; everything in flight is aborted |
  | Disabled | The caller's own `disabled`: field greyed, no requests |
  | Signed out | No difference. The routes are `auth: "none"` |
  | Removed / banned / blocked / not found | Cannot happen: no Togeda call |
  | Dormant on prod | Cannot happen: no Togeda call. Prod and dev behave identically |

- **After it's done:** nothing else updates. `PlaceSearch` owns no state outside itself; the caller
  decides what a pick means (a form field here, the feed centre in 2.2).

### The register details screen's City field (this ticket's only consumer)

- **Entry points:** `AuthModal`, screens `registerDetails` and `googleProfile`.
- **Walkthrough:** unchanged from today, except that the field is `PlaceSearch` in cities mode and
  **no longer asks for the browser's position when the screen opens**. The field starts empty.
  Create Profile stays disabled until a city is picked.
- **States:** the table above, plus the form's own "Please select your city." when the person
  submits with no pick (today's behaviour, kept).
- **After it's done:** the picked place becomes the profile's `location` in the `addBasicInfo` body,
  with iOS's field mapping (rule 14). Everything else on that screen is untouched.

### `reverseGeocode` → `GET /api/places/reverse`

No screen. It answers the city place at a coordinate, named in English, or `null`. Its UI consumers
are 2.2 (naming the "Current location" row) and 5.2 (the address under the pin), so in this ticket
it ships with unit tests and **no browser QA**. The ROADMAP puts it here because both of those
tickets need it and it is the same Google surface.

## Rules

Each rule is testable. `L<n>` is a line in the iOS file named.

**Search**

1. A query is "present" only when it has a non-space character; it is trimmed before it is sent. An
   empty query aborts the search in flight and empties the list —
   `LocationSearchViewModel.swift:19-24,34-36`.
2. Changing the query clears the finished, failed and pick-error flags and abandons any pick being
   resolved, so a stale error never sits over fresh results — `LocationSearchViewModel.swift:14-18`.
3. Suggestions are requested 300 ms after the last keystroke. iOS's completer streams without a
   debounce, and its own typed-search view model uses 500 ms (`LocationPickerViewModel.swift:38`);
   300 ms is this repo's standard (`web-rules.md` § races) and Google bills per request.
4. Only the newest request may write to the screen: each carries a sequence number, an older
   answer is dropped, and its `AbortController` is aborted — the pattern of
   `features/event-join/hooks/useTicketCheckout.ts:47-70`.
5. In **cities** mode only cities and towns are offered (`includedPrimaryTypes: ["(cities)"]`),
   which is iOS 18's `MKAddressFilter(including: .locality)` — `LocationSearchViewModel.swift:46-48`.
6. In **places** mode addresses and points of interest are both offered —
   `LocationPickerViewModel.swift:273`.
7. When the caller gives a bias, it is a rectangle **1,000 km across** centred on that point
   (±500 km north/south and east/west), matching
   `MKCoordinateRegion(center:latitudinalMeters: 1_000_000, longitudinalMeters: 1_000_000)` —
   `LocationSearchViewModel.swift:52-55`. A bias only ranks; places outside it are still offered.
   Google caps a bias **circle** at 50 km, so the rectangle is not a style choice. Latitude is
   clamped to ±90 and longitude wraps at ±180.
8. With no bias, no bias is sent. Google then ranks by the caller's IP, which on this route is **our
   server's**, not the person's — so results are country-neutral rather than near the person. iOS
   ranks by the last GPS fix. 2.2 and 1.8 pass a real bias, and that is where iOS's ranking comes
   back. Recorded as an accepted difference, not a bug.
9. Every request asks for English (`languageCode: "en"`), so names do not follow the browser's
   language. iOS reaches the same result by reverse-geocoding the pick with `Locale("en_US")` when
   the phone is not English — `LocationSearchViewModel.swift:100-104`, `FeedLocationStore.swift:38-43`.
10. At most five suggestions are shown — Google's default. Today's web hook slices to four
    (`useCityAutocomplete.ts:107`); iOS shows everything the completer returns.
11. An empty suggestion list is the no-match state, not a failure. Any non-ok answer from our route,
    and any thrown fetch, is the search-failed state. iOS has to tell those apart by error code
    (`MKError.placemarkNotFound`, `LocationSearchViewModel.swift:63-69`).
12. One session token covers a query's keystrokes and the resolve that follows, so Google bills one
    session instead of per request. The browser mints it (`crypto.randomUUID()`), sends it on both
    routes, and starts a new one after each resolved pick. The routes validate it as a UUID and
    forward it; nothing about it is trusted, because it only groups Google's billing.
13. A field keeps the last 20 answers it received, keyed by mode, query and bias, and answers a
    repeat from memory instead of asking again. Google's terms allow caching autocomplete results
    for a session; this is in memory only and dies with the component.

**Picking**

14. Picking resolves exactly one suggestion at a time. While it resolves, every row is disabled —
    `LocationSearchSheet.swift:298`.
15. A resolved **city place** carries: `name` = `"<city>, <country>"` (just the city when the
    country is unknown), `city`, `state`, `country`, and the place's own coordinates. `address` is
    left out. That is iOS: `LocationPickerViewModel.swift:186` sets
    `name = "\(cityName), \(country)"`, and `RegistrationViewModel.swift:35-42` sends
    `address: returnedPlace.street`, which is `nil` for a city (`Models/Location.swift:40-52`).
    **Today's web sends something different** — `name` is the bare city and `address` the formatted
    address (`useCityAutocomplete.ts:132-138`) — so this is a behaviour fix, not a refactor.
16. The city of a resolved place is its `locality`, or its `postal_town`, or its
    `administrative_area_level_3`. **In cities mode only**, a place that names none of the three
    falls back to its own display name — iOS's `placemark.locality ?? item.name`
    (`LocationSearchViewModel.swift:93`, `FeedLocationStore.swift:41`). A **venue place** does not:
    a venue Google gives no locality for keeps `city` empty rather than repeating its own name,
    which is what iOS's `Place(mapItem:)` does with a nil `locality`.
17. In cities mode, a resolved place that yields no city, or that carries a `street_number` or a
    `route`, is refused: the route answers 422 `NOT_A_CITY` and the field shows "Choose a city or
    town." — `LocationSearchViewModel.swift:93-96`.
    - **Deviation:** iOS's street-level test (`LocationPickerViewModel.swift:177-182`) drops a
      result on `thoroughfare`, `subThoroughfare` **or `postalCode`**. The web ports the first two
      and leaves `postalCode` out: MapKit rarely puts a postcode on a locality placemark, but
      Google does for a town with a single postcode, so porting it literally would refuse real
      towns. The suggest call already asks Google for `includedPrimaryTypes: ["(cities)"]`, so this
      test is a backstop, not the filter.
18. A resolved **venue place** carries: `name` = the place's display name, `address` = street number
    and route joined by a space (left out when there is neither), `city` (empty when Google names
    none), `state`, `country`, and coordinates — `Models/Location.swift:36-52`.
19. When Google answers no such place, the route answers 404 `NOT_FOUND` and the message is
    "Couldn't open that place. Please try again." — `LocationSearchViewModel.swift:88-91`.
20. A place's coordinates are the resolved place's own, except that a caller who supplies an exact
    point (5.2's pin) keeps that point — `Models/Location.swift:140-146`.
21. Enter picks the highlighted row, or the first row when none is highlighted —
    `LocationSearchSheet.swift:117-121`.
22. A place's title reads `"City, Country"`, or just the city when the country is empty —
    `FeedLocationStore.swift:21-23`; test `FeedLocationStoreTests.swift:159-162`.
23. Two city places are the same city when city and country match ignoring case —
    `FeedLocationStore.swift:29-32`.
24. A backend `BaseLocation` becomes a city place as `city ?? name`, `country ?? ""`, and its
    coordinates — `FeedLocationStore.swift:48-51`; tests `FeedLocationStoreTests.swift:166-177`.

**Reverse geocoding**

25. `reverseGeocode` answers the city place at a coordinate in English, keeping the coordinate it
    was given (not the matched place's centre), and `null` when nothing matches —
    `FeedLocationStore.swift:38-43`.
26. A reverse lookup that fails answers an error, not `null`. The Geocoding API answers HTTP 200
    even when it refuses, so its own `status` field is the only thing that tells "no city here"
    (`ZERO_RESULTS`) from a refused key or a spent quota (`REQUEST_DENIED`, `OVER_QUERY_LIMIT`):
    only the first is `{ place: null }`, the rest are 502. iOS cannot see this distinction —
    `CLGeocoder` hands it one error — and its callers just stop saying "Locating…"
    (`FeedLocationStore.swift:166-173`); on the web a caller that wants that behaviour still gets
    it by treating a failed read as unknown, but a broken key now shows up in the logs instead of
    looking like an ocean.

**Our routes**

27. The three routes are `GET /api/places/suggest`, `/api/places/resolve` and `/api/places/reverse`,
    each built with `defineRoute`, each `auth: "none"` (registration happens signed out), each with
    its own rate limit, counted per IP (`defineRoute` always keys `auth: "none"` by IP).
28. Every input is zod-checked: the query is trimmed and capped at 200 characters, the mode is an
    enum, the place id is capped at 300 characters, the session token must be a UUID, and
    coordinates are bounded (−90…90, −180…180). Nothing reaches Google unchecked.
29. Google's key never reaches the browser. The routes read `GOOGLE_MAPS_SERVER_KEY` (server-only,
     optional in `src/env.js`). `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` stays exactly as it is, used only
     by the event and club pages' embedded map.
30. With no key configured, the routes answer 503 and log one line. They never fall back to the
    legacy Places classes, and they never call Google without a key.
31. Google's JSON is parsed with zod before anything is read from it (`web-rules.md` rule 7), and
    only our own mapped shape is sent to the browser — never Google's response, which carries
    fields and ids the UI has no use for.
32. Errors are distinguished by **status and `code`**, never by message text (`web-rules.md`
    rule 4): 422 `NOT_A_CITY`, 404 `NOT_FOUND`, 503 `PLACES_UNAVAILABLE`, 429 from the limiter, and
    anything else a failure. The user-facing strings live in the client, not in the routes.
33. Google is called with a 6-second timeout (`AbortSignal.timeout`); a timeout is a failure, not a
    hang. The repo's backend client sets its own timeout the same way.

**Geolocation**

34. This ticket asks the browser for a position **nowhere**. The register screen's automatic request
    is deleted with the hook. The product rule it broke: "Ask for geolocation only after a user
    action" (`CLAUDE.md` § Product rules, § Security).
35. `nominatim.openstreetmap.org` is no longer contacted, and leaves the CSP in the same change.

**Rendering**

36. Bold matching is computed on the client: each word of the trimmed query is found in the row's
    text, case-insensitively, and those spans are bold. Google's own match offsets are **not** used
    — they are byte offsets, which would bold the wrong characters in Cyrillic city names, and this
    app has Bulgarian users. iOS gets the ranges from MapKit (`CompletionRow.highlightedTitle`,
    `LocationPicker.swift:604-643`); the result on screen is the same.
37. Rows are text spans. No `innerHTML`, no `dangerouslySetInnerHTML` (`CLAUDE.md` § Security).
38. A query echoed in the no-match line is rendered as text inside the curly quotes iOS uses
    (U+201C/U+201D) — `LocationSearchSheet.swift:320`.

## Exact copy

Verbatim from iOS unless the last column says otherwise.

| Where | iOS text (verbatim) | Web text |
|---|---|---|
| Searching | `Searching…` | same — `LocationSearchSheet.swift:331` |
| No match, cities | `No cities match “<query>”` | same — `:320` |
| No match, cities, second line | `Check the spelling or try a nearby town.` | same — `:326` |
| No match, places | — (iOS shows an empty list) | **new:** `No places match “<query>”` + the same second line. The module needs a state here; iOS's map picker has none |
| Search failed | `Couldn't search right now` | same — `:309` |
| Search failed, second line | `Check your connection and try again.` | same — `:314` |
| Pick is not a city | `Choose a city or town.` | same — `LocationSearchViewModel.swift:94` |
| Pick found nothing | `Couldn't open that place. Please try again.` | same — `:89` |
| Field placeholder, cities | `Search for a city or town` (feed sheet `:111`); `Search for City` (register `RegistrationLocationView.swift:35`) | **kept as today's web field:** `Search your city…` — the owner confirmed on 2026-12-07 that the register screen's copy belongs to 1.1/1.5 |
| Field label (register) | `Where are you from?` (a page title on iOS) | **kept as today's web field:** `City` |
| Nothing picked (register) | `Plese enter a location before you proceed.` (the typo is in the source) | **kept as today's web field:** `Please select your city.` The typo is not ported |
| Clear the field | `Clear search` (accessibility label, `:131`) | same |
| Register helper line | `Please enter both a city and a country (e.g. "London, United Kingdom").` | **left out:** the cities filter makes it impossible to pick anything else. 1.5 may bring it back |

Route fallback strings are never shown to anyone (the client branches on status and `code`), but they
are written as sentences anyway, in case a future caller renders one: "Couldn't search right now.",
"Couldn't open that place. Please try again.", "Couldn't look up that location."

## API contract

**No Togeda backend operation is called.** `api-map.md` (next to this file) scanned the six iOS files
that drive places and found two calls, both in the map view model (`findPostsInVisibleRegion`,
`searchPosts`) — tickets 2.7 and 2.6, not this one. `openapi/openapi.yaml` is untouched and needs no
refresh. The only backend type involved is read-only and already aliased: `BaseLocation`
(`src/lib/api/types.ts:13`; `name`, `latitude`, `longitude` required, the rest optional —
`openapi/openapi.yaml:17817-17838`). The slice maps **into** it (rule 15) and **out of** it (rule 24).

### `GET /api/places/suggest`

- **Used for:** the suggestion list as the person types.
- **Route:** `src/app/api/places/suggest/route.ts` (new) · rate limit `places:suggest` **60/min**
  (one person filling in a city makes 3–6; the limit leaves room for a shared IP) · `auth: "none"`.
- **Query** (`placeSuggestQuerySchema`): `q` (trimmed, 1–200), `mode` (`cities` | `places`),
  `sessionToken` (uuid, optional), `lat`/`lon` (coerced numbers, bounded, both or neither).
- **Calls:** `POST https://places.googleapis.com/v1/places:autocomplete`, `X-Goog-Api-Key`,
  body `{ input, includedPrimaryTypes?, locationBias?, languageCode: "en", sessionToken? }`.
- **Answers:** `PlaceSuggestionsResponse` = `{ suggestions: { id, main, secondary }[] }` — at most
  five, nothing of Google's own shape.
- **Errors → UI:**

| Status / code | Meaning | UI |
|---|---|---|
| 200, empty list | No match | "No cities match “…”" |
| 400 | A query our schema refused (only a bug can cause it) | search-failed |
| 429 | Our rate limit | search-failed |
| 503 `PLACES_UNAVAILABLE` | No server key | search-failed |
| 502 / 500 | Google refused, timed out, or answered something unparseable | search-failed |

- **Prod:** identical on prod and dev; no backend involvement.

### `GET /api/places/resolve`

- **Used for:** turning the tapped suggestion into a place.
- **Route:** `src/app/api/places/resolve/route.ts` (new) · rate limit `places:resolve` **20/min** ·
  `auth: "none"`.
- **Query** (`placeResolveQuerySchema`): `id` (1–300), `mode`, `sessionToken` (uuid, optional).
- **Calls:** `GET https://places.googleapis.com/v1/places/{id}?languageCode=en`, with
  `X-Goog-FieldMask: id,displayName,formattedAddress,location,addressComponents`. Google bills
  Place Details by the fields asked for, and nothing reads `types`: the cities filter is the
  suggest call's `includedPrimaryTypes`, and rule 17 reads the address components.
- **Answers:** `PlaceResolveResponse` = `{ place: ResolvedPlace }`, where `ResolvedPlace` is our own
  `{ name, address?, city, state, country, latitude, longitude }`.
- **Errors → UI:**

| Status / code | Meaning | UI |
|---|---|---|
| 404 `NOT_FOUND` | Google has no such place | "Couldn't open that place. Please try again." |
| 422 `NOT_A_CITY` | cities mode, and the place is not a city (rule 17) | "Choose a city or town." |
| 429 / 503 / 502 / 500 | As above | "Couldn't open that place. Please try again." |

### `GET /api/places/reverse`

- **Used for:** naming a coordinate (2.2, 5.2). No consumer in this ticket.
- **Route:** `src/app/api/places/reverse/route.ts` (new) · rate limit `places:reverse` **20/min** ·
  `auth: "none"`.
- **Query** (`placeReverseQuerySchema`): `lat`, `lon` (coerced, bounded).
- **Calls:** `GET https://maps.googleapis.com/maps/api/geocode/json?latlng=…&language=en`.
- **Answers:** `PlaceReverseResponse` = `{ place: CityPlace | null }`, the coordinate kept as given
  (rule 25).
- **Errors → UI:** `{ place: null }` only where Google found nothing (`ZERO_RESULTS`, or a result
  with no city in it); a refusal in Google's `status` field, a transport failure or a missing key
  is 502/503 (rule 26).

## Web flow design

- **URLs:** no page. Three `/api/places/*` routes, which answer `Cache-Control: private, no-store`
  like every other route (`defineRoute`).
- **Entry points:** the City field on the register details and Google-profile screens of `AuthModal`.
- **Signed-out path:** registration *is* the signed-out path, which is why the routes are
  `auth: "none"`.
- **Back, reload, share:** nothing is persisted. A reload empties the field, exactly as today.
  (2.2 adds the remembered recents, through `lib/storage`.)
- **Mobile vs desktop:**
  - 390 px: the field is full width; results are a list under it inside the modal's scroll area, each
    row at least 44 px tall, and the list scrolls with the form rather than being clipped.
  - 768 px and 1280 px: the same list, anchored under the field, `max-h-72` and scrollable.
  - The field is 16 px text so iOS Safari does not zoom (`ui-adaptation.md` § mobile).
- **Keyboard:** `role="combobox"` on the input with `aria-expanded`, `aria-controls` and
  `aria-activedescendant`; `role="listbox"` and `role="option"` on the list. ↓/↑ move the highlight,
  Enter picks (rule 21) while the list is open and never once Escape has closed it, Escape closes
  the list and keeps the text, Tab leaves the field and closes the list. A row picks on `click`,
  with `mousedown` only used to keep the focus in the field, so a screen reader's own activation
  picks too. The status line is an `aria-live="polite"` region, and it names what the field looks
  for ("3 cities found", "2 places found"). Today's dropdown is mouse-only — it picks on
  `onMouseDown` and has no roles at all (`AuthModal.tsx:992-1008`), so this is a fix inside the
  code being replaced.

## Adaptation decisions

| iOS pattern | Web pattern | Why |
|---|---|---|
| MapKit on the device | Google Places and Geocoding **through our server** | The owner's decision of 2026-12-07 (see the box at the top). MapKit JS would need a second vendor and an Apple key |
| A streaming completer with no debounce | 300 ms debounce | Google bills per request; the repo's standard is 300 ms |
| Bias region 1,000 km across (a square) | A bias **rectangle** of the same size | A Google bias circle is capped at 50 km; a rectangle carries iOS's number exactly |
| Ranking by the user's GPS when no bias is given | Ranking by our server's IP | Rule 8. 2.2 and 1.8 pass a real bias |
| English via a second geocode of the pick | `languageCode: "en"` on every request | One request fewer, same result |
| iOS < 18 digit-sniffing filter on suggestions (`citiesOnly`) | Not ported; the type filter does it | `includedPrimaryTypes: ["(cities)"]` is server-side and exact. The post-pick city check **is** ported (rule 17) |
| MapKit match ranges for the bold part | Computed from the query on the client | Google's offsets are byte offsets; see rule 36 |
| Error codes to tell "nothing found" from a failure | An empty list means no match; a non-ok status means failure | Rule 11 |
| Haptic feedback on a pick | Nothing | No web equivalent |
| Suggestion rows as a sheet list (60 pt rows, dividers) | A listbox under the field | The only consumer in this ticket is a field inside a modal. 2.2 mounts the same component as a full list |
| A new screen for the city step | No new screen | 1.1 and 1.5 own the screens; this ticket only swaps the engine behind the existing field |
| `LocationManager` (CoreLocation) | Nothing in this ticket | iOS's city step never asks for a position. The web's automatic request is deleted. 2.2 adds a user-pressed "Current location" |

## Security and abuse review

### Per route

All three: `defineRoute`, `auth: "none"`, rate-limited per IP, zod on every query value,
`Cache-Control: private, no-store`, and `errors.forwardMessage: false` — there is no backend message
to forward, and nothing Google says should reach a person.

| Route | Who may call it | What stops repeats | What the browser is trusted with | What leaves our server |
|---|---|---|---|---|
| `suggest` | anyone, signed in or out | 60/min per IP; a 300 ms debounce and a 20-entry client cache before that | nothing: the query is trimmed and capped, the mode is an enum, the bias is bounded, the session token is only a billing group | the typed query, the mode, the bias when given, to Google |
| `resolve` | anyone | 20/min per IP | nothing: a capped opaque id. A forged id answers 404 | the place id, to Google |
| `reverse` | anyone | 20/min per IP | nothing: bounded coordinates | the coordinate, to Google |

- **The key.** `GOOGLE_MAPS_SERVER_KEY` is a server env value, never in a bundle, never in a
  response, never logged. This is the change that removes the billing exposure: a scraped
  `NEXT_PUBLIC_` key could be used by anyone, while our routes bound the spend with the repo's own
  limiter. The limiter is per instance and in memory (`lib/http/rate-limit.ts`), so it slows abuse
  rather than stopping it; **a daily quota cap per API in Google Cloud is still wanted** (§ Blocked).
- **No person's identity or data** is in any of these requests. No session is needed, no Togeda id is
  sent, nothing is written. A `userId` is never accepted, because none is used.
- **Removed:** the browser's position is no longer requested without a user action, and no longer
  sent to `nominatim.openstreetmap.org`. The hand-set `User-Agent: togeda-web-app` header goes with it.
- **Google's JSON is untrusted input:** parsed with zod (rule 31), read field by field with `?? ""`,
  no `!`, no `as`. Only our mapped shape reaches the browser.
- **CSP** (`src/lib/http/csp.ts`). On the server route this ticket makes the policy **narrower**, not
  wider — the answer the owner asked about changed:

  | Directive | Change | Why |
  |---|---|---|
  | `connect-src` | **remove** `https://nominatim.openstreetmap.org` | Rule 35; the constant is deleted |
  | `connect-src`, `script-src` | **remove** `https://maps.googleapis.com` | Nothing in the browser loads Maps JS once `useCityAutocomplete` is gone. Ticket 2.7 adds it back, with the `*.gstatic.com` / `*.googleapis.com` / `worker-src blob:` entries from Google's CSP guide, when the map tab first renders a map |
  | `frame-src` | unchanged | `https://www.google.com/maps/embed/` stays: `LocationMap` still frames it on the event and club pages |
  | everything else | unchanged | No new third-party origin: the browser now talks only to our own origin for places |

- **No `localStorage`.** The recents belong to 2.2. The 20-entry result cache is in memory.
- **Races:** rules 2, 4 and 14, plus an abort on unmount. No answer can write to an unmounted field.

### Known pre-existing issues this ticket touches

| Issue | Where | This ticket |
|---|---|---|
| The register screen asks for the browser's position as it opens and sends it to `nominatim.openstreetmap.org` | `src/features/auth/hooks/useCityAutocomplete.ts` | **Fixed** — the hook is deleted and the origin leaves the CSP. `web-rules.md` assigns this to 1.4 and 1.5 |
| The suggestion dropdown is mouse-only, with no roles, no keyboard and no focus ring | `src/features/auth/components/AuthModal.tsx:992-1008` | **Fixed** as part of the replacement |
| `!` on outside data in `usePhotoCrop.ts` | `src/features/auth/hooks/usePhotoCrop.ts` | Not touched (ticket 1.3) |

## Reuse and new code

**Reuse:** `defineRoute`, `validate`, the rate limiter, `call()`/`q()` from `lib/app-api/core.ts`,
`Spinner`, `Icon` (`magnifying-glass`, `map-pin`, `x-mark` — all present), `Banner`, the `AuthModal`
input classes (`Field` arrives with 1.1), `BaseLocation` from `lib/api/types.ts`, and the
sequence-number pattern from `features/event-join/hooks/useTicketCheckout.ts`.

**No new dependency.** Nothing is added to `package.json`; `@types/google.maps` is no longer needed
by this ticket at all (it stays for 2.7 and the embed).

**New primitives in `src/components/ui/`:** none. `PlaceSearch` belongs to the slice:
`src/features/places/README.md` already names it as a building block this slice owns.

**New files**

| File | What |
|---|---|
| `src/app/api/places/suggest/route.ts` | The suggest route |
| `src/app/api/places/resolve/route.ts` | The resolve route |
| `src/app/api/places/reverse/route.ts` | The reverse-geocode route |
| `src/features/places/server/google.ts` | `server-only`: the three Google calls, their zod parsing, the key and the timeout |
| `src/lib/app-api/schemas/places.ts` | The three query schemas |
| `src/lib/app-api/types/places.ts` | The three response types and the place types the browser sees |
| `src/lib/app-api/places.ts` | `placesApi.suggest / resolve / reverse` |
| `src/features/places/logic/place.ts` | `placeTitle`, `isSameCity`, `cityPlaceFromLocation`, `toBaseLocation`, `biasRectangle` |
| `src/features/places/logic/place.test.ts` | Ported from `FeedLocationStoreTests.swift` + the new rules |
| `src/features/places/logic/google.ts` | Pure mapping of Google's parsed shapes to ours, the city check, the highlight ranges |
| `src/features/places/logic/google.test.ts` | Fixtures for every mapping and refusal |
| `src/features/places/logic/search-status.ts` | The status → copy table (iOS's strings) |
| `src/features/places/logic/search-status.test.ts` | Every state's message, both modes |
| `src/features/places/hooks/usePlaceSearch.ts` | Query, debounce, sequence numbers, abort, cache, resolve, session token |
| `src/features/places/components/PlaceSearch.tsx` | The field, the listbox, the status line, the keyboard |

**Changed files**

| File | Change |
|---|---|
| `src/env.js` | `GOOGLE_MAPS_SERVER_KEY` (server, optional) |
| `.env.example` | The same name, with a comment |
| `src/lib/http/csp.ts` | Delete `NOMINATIM` and `GOOGLE_MAPS_JS` and their uses |
| `src/lib/http/csp.test.ts` | New cases: neither origin is in the policy any more |
| `src/test/api-routes.test.ts` | Three `placesApi` rows |
| `src/features/auth/components/AuthModal.tsx` | The City field block and the `regLocation` state → `PlaceSearch` + a nullable picked place; `addBasicInfo`'s location built with `toBaseLocation` (rule 15) |
| `src/features/auth/hooks/useCityAutocomplete.ts` | **Deleted** |
| `src/features/auth/README.md` | Drop `hooks/useCityAutocomplete.ts` from its code list |
| `src/features/places/README.md` | The files, the routes and the ticket's note |
| `docs/web-app/ROADMAP.md` | Rewrite the 1.4 line for the server route, and record the reversed decision |
| `CLAUDE.md` | 1.4's "what it left" lines, after the PR (START-HERE §3) |

## Phases

Each phase leaves `npm run check` green.

| # | Goal | Files | Done when |
|---|---|---|---|
| 1 | The CSP gets narrower; the roadmap records the decision | `lib/http/csp.ts`, `csp.test.ts`, `docs/web-app/ROADMAP.md` | Neither Google Maps JS nor nominatim is in the policy; tests pass |
| 2 | Pure logic and its tests | `features/places/logic/*` | Every ported iOS case and every new rule passes |
| 3 | The Google module and the three routes | `env.js`, `.env.example`, `features/places/server/google.ts`, `app/api/places/*`, `lib/app-api/*` | `api-routes.test.ts` passes; a missing key answers 503, not a crash |
| 4 | The hook | `features/places/hooks/usePlaceSearch.ts` | A stale answer cannot win; a new query aborts the old one |
| 5 | `PlaceSearch` with every state and the keyboard | `features/places/components/PlaceSearch.tsx` | Every state in § Behaviour is reachable; keyboard-only works |
| 6 | Swap the register field; delete the hook | `features/auth/*` | The register screen picks a city with no geolocation prompt; `addBasicInfo` carries iOS's mapping |

## Acceptance criteria

Ported iOS cases (`src/features/places/logic/place.test.ts` ← `UnitTests/FeedLocationStoreTests.swift`):

- [ ] `placeTitle({city:"Sofia",country:"Bulgaria"})` is `"Sofia, Bulgaria"`, and
      `placeTitle({city:"Sofia",country:""})` is `"Sofia"` — `:159-162`
- [ ] `cityPlaceFromLocation({name:"Sofia, Bulgaria",city:"Sofia",country:"Bulgaria",latitude:42.6977,longitude:23.3219})`
      equals `{city:"Sofia",country:"Bulgaria",latitude:42.6977,longitude:23.3219}` — `:166-170`
- [ ] `cityPlaceFromLocation({name:"Sofia",latitude:42.6977,longitude:23.3219})` gives city `"Sofia"`,
      country `""`, title `"Sofia"` — `:172-177`
- [ ] `isSameCity` is true for `"sofia"`/`"Sofia"` with the same country and different coordinates,
      false across countries — `FeedLocationStore.swift:29-32`, tests `:73-82`

New cases from these rules:

- [ ] `biasRectangle` around 42.6977, 23.3219 spans ±500 km, and clamps at the poles and wraps at
      the date line — rule 7
- [ ] A Google city place maps to `name: "Sofia, Bulgaria"` with no `address` — rule 15
- [ ] The city falls back `locality` → `postal_town` → `administrative_area_level_3`, and in cities
      mode only, on to the display name; a venue with no locality keeps `city` empty — rule 16
- [ ] A place with no city, or with a `street_number` or `route`, is refused in cities mode — rule 17
- [ ] A venue place maps `name` to the display name and `address` to `"<street_number> <route>"`,
      and leaves `address` out when there is neither — rule 18
- [ ] Google's autocomplete JSON that is missing fields, or shaped wrongly, is rejected by the zod
      parse rather than read with `?? ""` — rule 31
- [ ] No match gives `No cities match “sofiaa”` in cities mode and `No places match “sofiaa”` in
      places mode; a non-ok status gives "Couldn't search right now" — rules 11, 32
- [ ] `highlightRanges("Sofia, Bulgaria", "sof bul")` marks both words, and a Cyrillic name is marked
      at the right characters — rule 36
- [ ] `toBaseLocation` of a city place omits `address` and satisfies `Schemas["BaseLocation"]` — rule 15
- [ ] A reverse lookup keeps the coordinate it was given; `ZERO_RESULTS` is `{ place: null }`, while
      `REQUEST_DENIED` or `OVER_QUERY_LIMIT` is a failure — rules 25, 26
- [ ] `?lat=` with no value is refused rather than read as latitude 0 — rule 28
- [ ] The hook drops a superseded answer, aborts the previous request, and clears a pick error when
      the query changes — rules 2, 4
- [ ] A query of spaces only makes no request — rule 1
- [ ] `csp.test.ts`: the policy carries neither `nominatim.openstreetmap.org` nor
      `maps.googleapis.com`, and still has no `'unsafe-eval'` in production

Behaviour the browser pass must confirm:

- [ ] The register screen opens with **no** geolocation prompt and no third-party request
- [ ] A city picked there sends `location.name = "City, Country"` and no `address`
- [ ] The field works with the keyboard alone, and the focus ring is visible
- [ ] No CSP violation in the console at any of the three widths
- [ ] With Places API (New) not yet enabled, the field shows "Couldn't search right now" and the
      page keeps working (this is today's expected state; see § Blocked)

## QA script (Chrome, run automatically)

- **Data needed:** none. Everything up to Create Profile needs no account, and **no account is
  created**: `.env` points `BACKEND_URL` at production, so the submit step is not walked.
- **Widths:** 390 × 844, 768 × 1024, 1280 × 800.
- **Setup:** `npm install` and a `.env` in this worktree (both done: `.env` is a copy of the main
  checkout's, plus `GOOGLE_MAPS_SERVER_KEY`), then `npm run dev`.

1. Open `/` signed out → Log in → Register → reach the details screen. **Expect:** no permission
   prompt, no request to `nominatim` or `maps.googleapis.com`, the City field empty.
2. Type `sof`. **Expect:** one `GET /api/places/suggest` about 300 ms after the last keystroke.
   With the Google API enabled: up to five city rows with `sof` in bold. Until then: "Couldn't
   search right now" and "Check your connection and try again."
3. Type the rest of `sofia` quickly. **Expect:** one further request, never a mix of two answers.
4. Pick "Sofia, Bulgaria" *(needs the API enabled)*. **Expect:** a spinner on that row, the other
   rows dead, then the field reads `Sofia, Bulgaria`.
5. Press ×. **Expect:** the field and the list empty; no further request.
6. Type `zzzzqqq` *(needs the API enabled)*. **Expect:** `No cities match “zzzzqqq”`.
7. Go offline (DevTools) and type `par`. **Expect:** "Couldn't search right now" — not a blank list
   and not a crash.
8. Unset `GOOGLE_MAPS_SERVER_KEY` and restart; type. **Expect:** a 503 from our route and the same
   search-failed state; the page otherwise fine.
9. Keyboard only: Tab to City, type, ↓ ↓ ↑, Enter. **Expect:** the highlight moves visibly, Enter
   picks it, focus stays in the field; Escape closes the list and keeps the text.
10. Submit the details screen with nothing picked. **Expect:** "Please select your city." (no
    network).
11. Repeat 2, 7 and 9 at 768 and 1280. **Expect:** the list never escapes the modal and nothing
    overlaps.
12. Console and network after each flow: no error, no CSP violation, and no request to any
    third-party host from the browser.
13. Open an event page with a location. **Expect:** its embedded map still renders — the CSP change
    removed `maps.googleapis.com`, which that iframe does not use.
- **Prod check:** nothing to check — the feature calls no Togeda endpoint, so prod and dev behave
  identically. Step 13 runs against prod, which is what `.env` points at.

## Blocked on the project owner

The server route removes the referrer blocker (no localhost entry is needed any more). What remains:

1. **Enable Places API (New)** on the Google Cloud project. Until then, `suggest` and `resolve`
   answer a Google error, which the field shows as "Couldn't search right now". The legacy Places
   API is **not** used as a fallback: Google has closed it to new customers and it would have to be
   replaced again later.
2. **Enable the Geocoding API** (for `reverse`, first used by 2.2).
3. **A daily quota cap per API**, so our own rate limiter is not the only bound on the spend.
4. **Optional, wanted later:** a separate server-side key, IP-restricted, so the browser key and the
   server key can be rotated apart. The code already reads its own env value
   (`GOOGLE_MAPS_SERVER_KEY`), so this is a config change with no code change. For now that value is
   the existing key.

Everything in phases 1-6 is built and unit-tested without any of these. The browser pass covers
every state except real suggestions and a real pick (steps 4 and 6), which are reported as untested
until 1 and 2 are done.

## Coordination with the other open tickets

- **1.3 `media`** also edits `src/lib/http/csp.ts` — it adds the S3 buckets to `img-src`, this ticket
  deletes two constants and their uses in `script-src` and `connect-src`. Different directives, same
  file: expect **one small textual conflict**, resolved by keeping 1.3's additions and this ticket's
  deletions. `csp.test.ts` may conflict the same way. Nothing else overlaps.
- **1.1 `auth-pages`** rewrites `AuthModal` into `/register` and friends, and will touch the exact
  lines this ticket changes. The files this ticket needs inside `src/features/auth/` are only:
  - `components/AuthModal.tsx` — the City field block and the `regLocation` state
  - `hooks/useCityAutocomplete.ts` — deleted
  - `README.md` — one line

  **If 1.1 is merged first,** phase 6 moves onto 1.1's register page; nothing else changes. **If 1.1
  is still unmerged when 1.4 builds,** phase 6 branches off `web/1.1-auth-pages` (START-HERE §3), or
  1.1 adopts `PlaceSearch` directly. Phases 1-5 touch nothing 1.1 owns.
- **2.2, 2.7, 5.2** consume this module later. 2.7 is where the browser's Maps JS loader and
  Google's CSP entries arrive.

## Decisions settled on 2026-12-07

1. **The lookups run on our server**, not in the browser (the box at the top). The browser path is
   not built and not left in the code.
2. **`places` mode and `reverseGeocode` are built now**, unit-tested, with no screen until 2.2, 2.7
   and 5.2. They are reported as not browser-tested.
3. **The register screen's copy stays as it is on the web today** for the label, placeholder and
   "Please select your city."; iOS's strings are used only for the states that are new.
4. **The env value is `GOOGLE_MAPS_SERVER_KEY`**, server-only and optional, set to the existing key
   for now.

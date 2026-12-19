# `feed`

Home: the Events, Clubs and Friends feeds, the cards they draw, and the sheets a card opens.

- **Routes:** `/` (signed in; signed-out visitors get the welcome page)
- **iOS:** `Core/Home/View/HomeView.swift`, `EventsFeedView`, `ClubsFeedView`, `FriendsFeedView`, `PostCell`, `ClubCell`, `Managers/PostsViewModel.swift`, `ClubsViewModel.swift`, `ActivityViewModel.swift`
- **Tickets:** 2.1 (done), 2.2 (feed location, done), 2.3 (filters, done) (`docs/web-app/ROADMAP.md`)
- **Shared building blocks it owns:** `EventCard`, `ClubCard` (the compact photo card the profile
  strips use, from 1.7), `FeedEventCard`, `FeedClubCard` (the full feed card, from 2.1), and
  `LocationOffBubble` (from 2.2 — the check-in ticket is its other caller)

## What 2.1 built

- `components/Home.tsx` — the three tabs, the feed centre line and the right rail at ≥ 1280 px
  (the inline sort pills it had were replaced by 2.3's sheet). `HomeRail.tsx` lists the viewer's next three events and asks for them
  only when that width is really on screen (`matchMedia`), so a phone never fetches the rail.
- `components/FeedCard.tsx` — the shell every feed card is built from: header with the owner and the
  ⋯ menu, the square photo, the action row, the chips. `FeedEventCard` and `FeedClubCard` are the two
  cards; both take an optional `above` node, which the Friends feed fills with its activity line.
- `components/FeedGrid.tsx` — one column on a phone, columns of ≥ 19 rem above, plus the skeleton and
  the failed-first-page state. `EventsFeed`, `ClubsFeed` and `FriendsFeed` are the three lists;
  `FeedSheets` keeps the join, membership and share sheets a card opens.
- `hooks/useFeeds.ts` — the three paged reads, including the duplicate-page chase (see below).
  `useSaveEvent` writes the bookmark optimistically; `hooks/cache.ts` moves what changed in one feed
  into the other lists that hold the same row, so a join or a save never needs a reload.
- `logic/` — the ported rules, each with a Vitest file: `tags` (the chips and their limits), `cards`
  (join icon, directions, member counts), `open` (whether a card opens a sheet or the page), `dto`
  (the server's shaping, including the `given()` null guard), `rows` (how a change rewrites a cached
  row), `activity`, `away`, `rail`.
- `server/profile-city.ts` — the city on the viewer's profile, where the feeds start before anybody
  picks anything (named `feed-centre.ts` until 2.2).

## What 2.2 built: where the feeds look

- `components/FeedLocationProvider.tsx` — the store (iOS `FeedLocationStore`), mounted around the
  app shell in `(main)/layout.tsx` so the choice survives a move from the feed to the map. It holds
  the selection, the five recents, the latest position and the city it was named as. **The selection
  and the recents are in `localStorage`; a position never is**, and `SessionProvider` forgets both
  when a session ends.
- `components/FeedLocationButton.tsx` — the page's `h1`: the city, "Locating…", "Near you", or
  "Choose a city" when there is no city anywhere. `HomeTopBar` takes it as `leading`, because
  `components/layout` may not import a feature.
- `components/FeedLocationSheet.tsx` — the sheet: Current location, the profile city, the recents
  with Clear and a × each, and 1.4's `PlaceSearch` in cities mode for anywhere else.
- `components/LocationOffBubble.tsx` — "Location is off" and the four things it costs. It belongs
  here and on a check-in event's page, nowhere else.
- `logic/feed-location.ts` — the rules: the two modes, the centre, the name, the recents, the 1 km
  re-name rule, the button's label and the storage round trip. `FeedLocationStoreTests.swift` is
  ported into `feed-location.test.ts` (four of its cases live in `features/places/logic/place.test.ts`,
  where 1.4 ported them).

## What 2.3 built: what the feeds are filtered by

- `components/FeedFilterButton.tsx` — the top bar's button (`HomeTopBar` takes it as `actions`, for
  the same import reason as `leading`) and its **dot**, which says the *applied* filters of the
  *open* feed differ from the defaults. The Friends feed has none, so it has no button.
- `components/FeedFilterSheet.tsx` and `components/FilterSections.tsx` — Cancel · "<Type> Filters" ·
  Reset, then Sort, Time (events only), Distance, Categories and "Remember these filters", with one
  Submit. Everything in the sheet is a **draft**: Cancel, Escape and the backdrop throw it away, and
  only Submit applies it. The city is **not** repeated here, though iOS has it in both places.
- `hooks/useFeedFilters.ts` — what each feed is filtered by, read from storage on mount and on every
  session change. Submit **fixes the time window to two instants there and then**, the way
  `applyFilter` stores `from` and `to` on the iOS view model: a `FeedSearch` recomputed from
  `new Date()` on each render would change the query key every render and fetch for ever.
- `logic/filters.ts` — every rule, pure: the two wire mappings (Newest is `NEARBY_NEWEST` on events
  and `CREATED_AT` on clubs), the seven windows, the 15-minute custom range, the 3 000 000 "Any
  distance" sentinel, the dot, the caption, and the three ways a saved filter is cut down on read.
  `FeedSortTests.swift` and `FeedFilterStoreTests.swift` are ported case for case into
  `filters.test.ts`.

The remembered filters are two `localStorage` keys through `lib/storage/local.ts`, so sign-out
forgets them with everything else under `togeda.`. **The location is not in them** — 2.2 keeps that
separately, as iOS does.

**A position is asked for only on the Current location press** — or, on a later load, when
`navigator.permissions` already reports `granted`, which shows nobody a prompt. **A city never
stands in for GPS**: check-in and travel mode read the browser themselves.

**The duplicate-page rule** (iOS `PostsViewModel.swift:207-211`): events are de-duplicated across
pages, and a page that is entirely rows we already hold means the feed asks for the next one at once.
`usePagedList` reports it as `duplicatePage`; `useChaseDuplicatePages` follows it at most three times,
so a backend that repeats a page forever cannot spin.

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

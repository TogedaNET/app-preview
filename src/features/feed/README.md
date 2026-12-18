# `feed`

Home: the Events, Clubs and Friends feeds, the cards they draw, and the sheets a card opens.

- **Routes:** `/` (signed in; signed-out visitors get the welcome page)
- **iOS:** `Core/Home/View/HomeView.swift`, `EventsFeedView`, `ClubsFeedView`, `FriendsFeedView`, `PostCell`, `ClubCell`, `Managers/PostsViewModel.swift`, `ClubsViewModel.swift`, `ActivityViewModel.swift`
- **Tickets:** 2.1 (done), 2.2 (feed location and filters), 2.3 (`docs/web-app/ROADMAP.md`)
- **Shared building blocks it owns:** `EventCard`, `ClubCard` (the compact photo card the profile
  strips use, from 1.7) and `FeedEventCard`, `FeedClubCard` (the full feed card, from 2.1)

## What 2.1 built

- `components/Home.tsx` — the three tabs, the sort control (Events only), the feed centre line and
  the right rail at ≥ 1280 px. `HomeRail.tsx` lists the viewer's next three events and asks for them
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
- `server/feed-centre.ts` — the city the feed is centred on, read from the viewer's profile until 2.2
  gives them a picker.

**The duplicate-page rule** (iOS `PostsViewModel.swift:207-211`): events are de-duplicated across
pages, and a page that is entirely rows we already hold means the feed asks for the next one at once.
`usePagedList` reports it as `duplicatePage`; `useChaseDuplicatePages` follows it at most three times,
so a backend that repeats a page forever cannot spin.

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

# `search`

Search across events, people and clubs, with recent searches per segment.

- **Route:** `/search`, in `(main)` and signed-in only (`requireSession`). iOS shows this as an
  overlay over the feed; the web makes it a route at every width, because results are paged and
  linkable — on a phone the search box is the top bar, which reads the same way.
- **iOS:** `Core/Search/*`, `Core/Home/ViewModel/HomeViewModel.swift`, `RecentSearchesViewModel`
- **Tickets:** 2.6 (`docs/web-app/ROADMAP.md`); the spec is `ios-port/search/SPEC.md`

What is here:

- `components/` — `SearchScreen` (the box, the segments, the panel), `SearchResults` (one list per
  segment), `RecentSearches`.
- `hooks/` — `useSearchResults` (three paged lists) and `useRecentSearches` (the stored list, and
  the re-read that happens before a recent is opened).
- `logic/` — `segments` (the three segments, iOS's copy, and `isAwaiting`), `recents` (the list
  rules and what a result remembers), `dto` (what the routes send).

Two things worth knowing before changing it:

- **The debounce is one second**, which is iOS's (`HomeViewModel.swift:172`), not the 300 ms the
  other search fields use.
- **The skeleton goes up from the first keystroke**, not when a request starts: iOS's
  `isAwaitingResults` compares the query that answered with the one in the box, and anything that
  asks the query's own `isFetching` instead flashes the recents for a second after every keystroke.

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/`
(`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. See
`docs/web-app/ARCHITECTURE.md` §3 for the import rules.

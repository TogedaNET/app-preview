# `src/components/lists`

List building blocks (ARCHITECTURE §10).

- **`InfiniteList`** (2.1) — a paged list drawn from `usePagedList`: the skeleton on the first page,
  the failed-first-page state (never an empty list, which would read as "there is nothing"), the
  empty state, the rows, and a footer that is either "No more …" or a Load more button which becomes
  Try again after a failed page. It asks for the next page from two places: the row seven from the
  end, which is iOS's rule, and the end of the list itself, which catches a jump to the bottom that
  never puts that row on screen. Give it stable `rows`, a `state` from `pagedListState` and a
  `loadNext`; it owns no data of its own.

`PersonRow`, `PeopleList`, `ListSkeleton` and `SearchField` are planned here by later tickets.

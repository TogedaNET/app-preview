# `src/components/lists`

List building blocks, used by every people list, feed and inbox (ARCHITECTURE §10).

Here today (built by ticket 3.3, the event's people screens):

- **`PeopleList`** — a paged list of people over `usePagedList`: the skeleton on the first load, the
  rows, Load more (which an `IntersectionObserver` also triggers, as iOS's `ListLoadingButton` loads
  itself `onAppear`), the empty state, and a first-page failure with Try again. A page that failed
  stops the observer and turns the button into a manual retry.
- **`PersonRow`** — one person: photo, name, the seal their user role earns, a status line and a
  slot on the right for a menu or buttons. `busy` is iOS's dimmed row with "Removing…".
- **`PersonRowSkeleton`** — iOS `UserListSkeleton`: eight rows, staggered pulse, the same varying
  name widths; `style="request"` adds the two decision buttons.
- **`SearchField`** — a search box that hands the caller a settled query (300 ms), with a clear
  button that reports an empty query at once.

Still reserved: `InfiniteList` (2.1 folds `PeopleList`'s paging into the feed's) and `ListSkeleton`.

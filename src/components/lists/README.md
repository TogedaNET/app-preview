# `src/components/lists`

List building blocks, used by every people list, feed and inbox (ARCHITECTURE §10).

- **`InfiniteList`** (2.1) — a paged list drawn from `usePagedList`: the skeleton on the first page,
  the failed-first-page state (never an empty list, which would read as "there is nothing"), the
  empty state, the rows, and a footer that is either "No more …" or a Load more button which becomes
  Try again after a failed page. It asks for the next page from two places: the row seven from the
  end, which is iOS's rule, and the end of the list itself, which catches a jump to the bottom that
  never puts that row on screen. Give it stable `rows`, a `state` from `pagedListState` and a
  `loadNext`; it owns no data of its own.
- **`PeopleList`** (3.3) — the same job for the event's and the club's people screens, built before
  `InfiniteList` existed: paging over `usePagedList`, an `IntersectionObserver` on Load more (as
  iOS's `ListLoadingButton` loads itself `onAppear`), the empty state, and a first-page failure with
  Try again. A page that failed stops the observer and turns the button into a manual retry.
- **`CardGrid`** (4.4) — `PeopleList` for photo cards: a paged grid of `EventCard`s or `ClubCard`s
  with the same five states, the same observer-plus-button paging, and iOS's end-of-list line. The
  profile's two full lists and the club's events list share it; 1.9 had it as a private `Shell`.
- **`PersonRow`** (3.3, copied here by 2.6) — one person: photo, name, the seal their user role
  earns, a status line and a slot on the right for a menu or buttons. `busy` is iOS's dimmed row
  with "Removing…".
- **`PersonRowSkeleton`** (3.3, copied here by 2.6) — iOS `UserListSkeleton`: eight rows, staggered
  pulse, the same varying name widths; `style="request"` adds the two decision buttons, and
  `comment` / `comment-tag` draw the reputation screen's five comment rows.
- **`SearchField`** (3.3, copied here by 2.6) — a search box that hands the caller a settled query
  (300 ms by default; search passes iOS's 1 s), with a clear button that reports an empty query at
  once. `onTypingChange` reports every keystroke, for a screen that must know the typing has moved
  on before the settled query catches up.

**Three components now page the same way.** `InfiniteList` (2.1), `PeopleList` (3.3) and `CardGrid`
(4.4) were each built on a branch that could not see the others, and all three wrap `usePagedList`
with the same five states. Folding them into one is the follow-up the stage merges leave open: no
merge needed it, and doing it inside a merge would have hidden a refactor in a resolution.

`ListSkeleton` is planned here by a later ticket.

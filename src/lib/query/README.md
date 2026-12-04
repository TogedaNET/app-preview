# `src/lib/query`

TanStack Query for the whole app (ARCHITECTURE §5).

- `client.ts`: `makeQueryClient()` and its defaults (30 s fresh; refetch when the tab is shown; reads retry once on a network error or a 5xx, never on a 4xx; writes never), `tabQueryClient()` (one client per tab, emptied by `emptyCache()` whenever the session changes; never swapped, since every `useQuery` keeps the client it started with), `readEmptiedAgain()` (after that render, `QueryProvider` reads again what is still shown and still enabled, e.g. after the About-you step signs someone in again), `readFresh()` (a flow's own read: it lets a read already on its way land, then reads fresh, one try, into the cache; a key it reads while a disabled `useQuery` watches it doesn't take the abort signal, or React's development-mode double mount cancels the read) and `FLOW_READ`.
- `QueryProvider.tsx`: mounted in the root layout inside `SessionProvider`.
- `keys.ts`: every query key. Keys start with the domain and the id.
- `events.ts`, `clubs.ts`, `users.ts` (`meQuery`: the signed-in person's profile, null while they have none; the shell and `AccountChecks` share it): one `queryOptions()` per read, wrapping the `lib/app-api` call with `unwrap()`. Here, not in a feature, so shared components read the same entry.
- `server.tsx` (`server-only`): `requestQueryClient()` (one per server request), `prefetch()` and `<Prefetched>`.
- `paged-list.ts`: the paging rules `usePagedList` runs (iOS `PagedListViewModel`), tested against a real `QueryClient`.

Never a module-level client on the server, and nothing persisted. React lives here only in the provider and the server helper.

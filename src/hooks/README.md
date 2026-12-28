# `src/hooks`

Cross-feature React hooks. Imports only `src/lib/`.

- `useLocationDenied.ts`: whether the browser has blocked this site's location (iOS `isLocationOff`). Read, never asked for, so it never prompts.
- `useNow.ts`: a clock that ticks while active.
- `usePagedList.ts`: one paged list (iOS `PagedListViewModel`); its rules and tests are in `src/lib/query/paged-list.ts`.
- `usePageStack.ts`: a sheet's page stack and journey, shared by the event and club join sheets; its reducer is tested.

Others (`useMediaQuery`, `useDebouncedValue`, `useIntersection`, `useOnline`, `useVisibility`) come when a ticket needs them.

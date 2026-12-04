# `src/components/states`

Full-page states, with iOS's copy (ticket 0.8):
- `NotFound`: an event or club link (the web's own design and copy), or any other address (`kind="page"`, iOS PageNotFoundView, with `GoBackButton`).
- `ServerError` (iOS InternalServerErrorView): "We hit a snag", retrying by itself (`retry.ts`, tested: 5 s, then 10 s, at once when the tab is shown). `RouteError` is the body of every `error.tsx`.
- `Offline` (iOS NoInternetConnectionView), shown by `OfflineGate` (root layout) as a full-screen cover while the browser is offline.
- `StateScreen`: the layout `ServerError` and `Offline` share.

`ErrorState` (a section that failed, with Retry) comes with the first list that needs it.

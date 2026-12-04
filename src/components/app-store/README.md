# `src/components/app-store`

The native app, from the web. The user agent is read here only to pick a store or a deep link, never to choose a layout.

- `StoreModal` ("Open in Togeda" for actions the web can't do; also `ContactOrganizerModal`, `useOpenInApp`), `AppRedirect` (opens the installed app from an `/in-app` link).
- `StoreButtons` (App Store and Google Play), `store-links.ts` (their URLs, `platformOf`, `storeUrlFor`).
- `AppOnlyState`: a page or part the web doesn't have yet, with the store buttons. The destinations later tickets build use it until then.
- `banner.ts` (+ test): the Get-the-app banner's 30-day cookie. The banner itself is `components/layout/GetTheAppBanner`.

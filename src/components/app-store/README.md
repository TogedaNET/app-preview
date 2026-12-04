# `src/components/app-store`

The native app, from the web. The user agent is read here only to pick a store or a deep link, never to choose a layout.

- `StoreModal` ("Open in Togeda" for actions the web can't do; also `ContactOrganizerModal`, `useOpenInApp`), `AppRedirect` (on the event and club pages: tries the installed app once, only when the address is an `/in-app` share or tier link; the link comes from `lib/links/app-link.ts`).
- `StoreButtons` (App Store and Google Play), `store-links.ts` (their URLs, `platformOf`, `storeUrlFor`).
- `AppOnlyState`: a page or part the web doesn't have yet, with the store buttons. The destinations later tickets build use it until then.
- `banner.ts` (+ test): the Get-the-app banner's 30-day cookie. The banner itself is `components/layout/GetTheAppBanner`.

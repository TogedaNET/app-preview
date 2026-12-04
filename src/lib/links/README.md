# `src/lib/links`

Link builders. Pure: safe in the browser, the routes and the tests.
- `urls.ts`: `SITE_URL`; `shareUrl(kind, id)` (iOS createURLLink: `https://app.togeda.net/in-app/<kind>?id=`, used by every share and copy-link); `eventPath`, `clubPath` (every internal link and return address); `canonicalUrl`; `withoutParams` and `STRIPE_RETURN_PARAMS` (cleaning an address after a trigger).
- `app-link.ts`: opening the installed app (iOS URLHandler.transformURL): `appTarget` reads an `/in-app` address, `appLink` builds the togedaapp:// or Android intent link, every id encoded.
- `metadata.ts`: `entityMetadata()`, an event or club's link preview (title, description, first photo, canonical, noindex when private).
- `calendar.ts`: the Google Calendar link and the `.ics` file.
- `returnTo.ts`: `safeReturnTo()` (only a same-origin relative path passes) and `loginPath()`.

The share and tier links render in place through `rewrites()` in `next.config.js`, and the legacy `/event?id=` and `/club?id=` redirect there (`redirects()`).

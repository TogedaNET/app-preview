# `src/lib/links`

Link builders:
- `calendar.ts`: the Google Calendar link, the `.ics` file and the `/in-app` event link.
- `returnTo.ts`: `safeReturnTo()` (only a same-origin relative path passes) and `loginPath()`.

Ticket 0.8 adds `shareUrl(kind, id)`, which always gives `https://app.togeda.net/in-app/<kind>?id=`.

# features/links

Links inside user-written text: which of them lead off Togeda, and what a reader is told before
following one. Ported from iOS `Components/OffPlatformLinks/`.

- `logic/off-platform.ts` — the rules: which URLs are flagged, as what, and how their domain reads.
  The rule list itself comes from `/app/config` (`lib/config/off-platform-links.ts` is the fallback).
- `logic/description.ts` — free text as the pieces a reader sees: plain text, links, flagged links,
  and where the ⚠︎ sign goes.
- `server/guarded-text.ts` — the server's entry point: the rules never reach the browser, only the
  finished segments do.
- `components/GuardedText.tsx` — draws those segments; a flagged link opens
  `components/OffPlatformLinkSheet.tsx` instead of leaving.

Scope: detection and the warning. Reporting a link is `features/reports` (ticket 2.5).

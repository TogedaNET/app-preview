# features/links

Links inside user-written text: which of them lead off Togeda, what a reader is told before
following one, and how an author writes and names them. Ported from iOS
`Components/OffPlatformLinks/` and `LinkTextEditor` / `LinkLabelSheet`.

**The reader's half** (ticket 3.1):

- `logic/off-platform.ts` — the rules: which URLs are flagged, as what, and how their domain reads.
  The rule list itself comes from `/app/config` (`lib/config/off-platform-links.ts` is the fallback).
- `logic/description.ts` — free text as the pieces a reader sees: plain text, links, flagged links,
  and where the ⚠︎ sign goes.
- `server/guarded-text.ts` — the server's entry point: the rules never reach the browser, only the
  finished segments do.
- `components/GuardedText.tsx` — draws those segments; a flagged link opens
  `components/OffPlatformLinkSheet.tsx` instead of leaving.

**The author's half** (ticket 5.3). The field's value *is* the markdown the backend stores, so the
writer and the reader share one parser (`logic/off-platform.ts`'s `textSpans`) and round-trip by
construction — `logic/editor.test.ts` proves it on a corpus.
- `logic/editor.ts` — the author's rules: which links are in the text, named or typed, what a rename
  writes, and the note's wording.
- `hooks/useOffPlatformCheck.ts` — asks `POST /api/links/off-platform` which of them are flagged. The
  rule list stays on the server, so the browser sends only the links, never the text around them.
- `components/DescriptionEditor.tsx` — the field: text, a Links list, the note, and the two sheets
  (`LinkLabelSheet.tsx` renames or opens one, `OffPlatformLinkInfoSheet.tsx` explains the flag).
- `components/TeamNote.tsx` — the team's note, shared by the reader's sheet and the author's.

Scope: detection and the warning. Reporting a link is `features/reports` (ticket 2.5).

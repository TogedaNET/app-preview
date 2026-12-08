# `sharing`

Share sheet (copy the `/in-app` link, Web Share, share into chats). The Get-the-app banner and `StoreModal` are shared UI in `src/components/app-store/`.

- **iOS:** `Components/SharePost/ShareView.swift`, `Helpers/StringHelpers.swift` (`createURLLink`)
- **Tickets:** 0.7, 2.4, 7.7 (`docs/web-app/ROADMAP.md`)
- **Code (from 1.7):** `components/ShareSheet.tsx` — the link, Copy link ("Copied" for 1.5 s) and
  the device's own share sheet where `navigator.share` exists. Every link comes from `shareUrl()`
  (`src/lib/links/urls.ts`). Sharing into a Togeda chat is 7.7's. `StoreModal` and `AppRedirect`
  live in `src/components/app-store/`, because shared components open them.
- **Shared building blocks it owns:** `ShareSheet`

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

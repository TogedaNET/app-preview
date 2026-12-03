# `sharing`

Share sheet (copy the `/in-app` link, Web Share, share into chats), the Get-the-app banner and `StoreModal` for app-only actions.

- **iOS:** `Components/SharePost/ShareView.swift`, `Helpers/StringHelpers.swift` (`createURLLink`)
- **Tickets:** 0.7, 2.4, 7.7 (`docs/web-app/ROADMAP.md`)
- **Code today (moves here in 0.1):** `src/app/components/StoreModal.tsx`, `AppRedirect.tsx`
- **Shared building blocks it owns:** `ShareSheet`

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders) · `schemas.ts` (zod). Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

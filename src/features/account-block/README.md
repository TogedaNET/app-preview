# `account-block`

Account and device blocks: the blocked cover, case status and the appeal form.

- **Routes:** `/blocked`
- **iOS:** `Components/Sheets/BlockedDeviceView.swift`, `AuthService.handleBlock`, `BlockCaseStore`
- **Tickets:** 1.6 (`docs/web-app/ROADMAP.md`)

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders) · `schemas.ts` (zod). Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

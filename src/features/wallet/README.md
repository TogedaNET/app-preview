# `wallet`

Stripe Connect: account status, onboarding link, dashboard link, change account.

- **Routes:** `/settings/wallet`
- **iOS:** `Stripe/StripeAccountDetailsView/*`, `Stripe/Wallet/*` (`WalletStatus.swift` is pure), `Managers/UserViewModel.swift`
- **iOS tests to port:** `WalletStatusTests`
- **Tickets:** 5.1 (`docs/web-app/ROADMAP.md`)

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

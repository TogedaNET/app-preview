# `payments`

Stripe Elements checkout, SetupIntent card update, seat-hold release. Used by event-join, tickets and club-membership.

- **Routes:** `/api/payments/*`
- **iOS:** `Stripe/StripeAccountViewModel.swift` (`SubscriptionPayment`), the PaymentSheet call sites
- **Tickets:** 0.1 (move), then whichever flow needs more (`docs/web-app/ROADMAP.md`)
- **Code today (moves here in 0.1):** `src/app/components/payment/*`, `src/app/api/payment-sheet/*`, `src/app/api/club-subscription/*`
- **Shared building blocks it owns:** `StripeCheckout`

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders) · `schemas.ts` (zod). Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

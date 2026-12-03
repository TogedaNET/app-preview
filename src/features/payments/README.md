# `payments`

Stripe Elements checkout, SetupIntent card update, seat-hold release. Used by event-join, tickets and club-membership.

- **Routes:** `/api/payments/*`
- **iOS:** `Stripe/StripeAccountViewModel.swift` (`SubscriptionPayment`), the PaymentSheet call sites
- **Tickets:** 0.1 (move), then whichever flow needs more (`docs/web-app/ROADMAP.md`)
- **Code:** `components/StripeCheckout.tsx`, `LazyStripeCheckout.tsx` (Stripe loads only when someone pays); `logic/errors.ts`, `logic/intent.ts`. Its routes are `src/app/api/events/[eventId]/payment-sheet`, `…/cart/payment-sheet`, `…/cart/hold` and `src/app/api/clubs/[clubId]/subscription/*`.
- **Shared building blocks it owns:** `StripeCheckout`

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

# `tickets`

Ticket logic (price labels, sale deadline, drafts), the buyer cart pieces, host ticket-type and promo-code editors, participants' tickets with check-in.

- **Routes:** `/event/[eventId]/tickets`
- **iOS:** `Core/EventView/View/Tickets/*`, `EventPriceFormatting.swift`, `TicketSaleDeadline.swift`, `Constants/GeneralData.swift` (`EventTicketLimits`)
- **Tickets:** 3.3, 5.5 (`docs/web-app/ROADMAP.md`)
- **Code:** `logic/` (sale deadline, the 5-minute hold, `isTicketed` — the one copy of that rule, which the join sheet imports; `features/event-join` may depend on this slice, never the other way). The buyer's ticket pages are in `event-join/components/checkout/` until the host editors arrive in 5.5.

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

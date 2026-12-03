# `tickets`

Ticket logic (price labels, sale deadline, drafts), the buyer cart pieces, host ticket-type and promo-code editors, participants' tickets with check-in.

- **Routes:** `/event/[eventId]/tickets`
- **iOS:** `Core/EventView/View/Tickets/*`, `EventPriceFormatting.swift`, `TicketSaleDeadline.swift`, `Constants/GeneralData.swift` (`EventTicketLimits`)
- **Tickets:** 3.3, 5.5 (`docs/web-app/ROADMAP.md`)
- **Code today (moves here in 0.1):** ticket checkout inside `src/app/components/event-join/`; `src/lib/pricing.ts`

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders) · `schemas.ts` (zod). Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

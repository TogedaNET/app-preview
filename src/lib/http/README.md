# `src/lib/http`

`server-only`.

- `defineRoute.ts`: how every `/api` route handler is built (ARCHITECTURE §6): session read → rate limit (per person, else per IP) → 401 → zod on path, query and body → handler → error mapping, and `Cache-Control: private, no-store` on every answer.
- `route-helpers.ts`: `routeError` (bans, blocks, 5xx, `forwardMessage`), `validate`, `badRequest`.
- `rate-limit.ts`: `hit()` against a `RateLimitStore`, in memory per instance today; one line swaps in a shared store (ticket 8.3). The middleware uses `hit()` for its refresh budget.
- `csrf.ts`: the same-origin rule the middleware applies to `/api` writes.
- `csp.ts`: the Content-Security-Policy and its nonce, which the middleware puts on every page and `/api` answer (ARCHITECTURE §7). Every third-party origin is listed here, with what loads it.

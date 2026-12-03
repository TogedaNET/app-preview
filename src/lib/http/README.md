# `src/lib/http`

`server-only`.

- `route-helpers.ts`: `parseBody`, `parseParams`, `routeError`.
- `rate-limit.ts`: in memory, per instance; `rateLimit()` for routes and `hit()` for the middleware.
- `csrf.ts`: the same-origin rule the middleware applies to `/api` writes.

Ticket 0.3 adds `defineRoute` (rate limit → session → zod → handler → `routeError`) and puts the limiter's store behind an interface.

# `src/lib/http`

`server-only`. `route-helpers.ts` (`parseBody`, `parseParams`, `routeError`) and `rate-limit.ts` (in memory, per instance). Ticket 0.3 adds `defineRoute` (rate limit → session → zod → handler → `routeError`) and the CSRF check, and puts the limiter's store behind an interface.

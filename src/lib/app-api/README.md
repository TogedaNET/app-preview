# `src/lib/app-api`

The contract between the browser and our own `/api` routes, one domain per file:

- `core.ts`: `call()` and the request builders. Never throws on an HTTP error; returns `{ ok, status, data }`.
- `<domain>.ts`: one function per route. `eventsApi`, `participationApi` (join, leave, cancel, for events and clubs), `clubsApi`, `authApi`, `uploadsApi`.
- `types/<domain>.ts`: the request and response types. Each route answers with `NextResponse.json<T>()` using them.
- `schemas/<domain>.ts`: the zod schemas the routes validate with; the request types derive from them.
- `errors.ts`: reading a failed answer (`banMessage`, `isAccountBlocked`, `failureMessage`), branching on status and `code` only.

Safe for client components: nothing here talks to the backend.

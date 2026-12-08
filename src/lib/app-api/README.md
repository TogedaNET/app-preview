# `src/lib/app-api`

The contract between the browser and our own `/api` routes, one domain per file:

- `core.ts`: `call()` and the request builders. Never throws on an HTTP error; returns `{ ok, status, data }`.
- `<domain>.ts`: one function per route, building its path (`/api/events/<id>/…`, `/api/clubs/<id>/…`). `eventsApi`, `participationApi` (join, leave, cancel, for events and clubs), `clubsApi`, `authApi`, `uploadsApi`, `placesApi` (city and place lookups, which go to Google on our server). `src/test/api-routes.test.ts` checks every call against the route files.
- `types/<domain>.ts`: the request and response types. Each route answers with `NextResponse.json<T>()` using them.
- `schemas/<domain>.ts`: the zod schemas the routes validate their body and query with; the request types derive from them. Path segments are checked with `src/lib/validation/params.ts`.
- `errors.ts`: reading a failed answer (`banMessage`, `isAccountBlocked`, `failureMessage`), branching on status, `code` and `caseId` only; `AppApiError` and `unwrap()`, which turn a refusal into a thrown error for query functions (the readers above take it as it is).

Safe for client components: nothing here talks to the backend.

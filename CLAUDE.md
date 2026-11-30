# app-preview

The Togeda web preview: public event and club pages, plus sign-in, join and payment flows, on Next.js 15 (App Router).

## Backend API

Every call to the Togeda backend goes through a typed client built from the backend's OpenAPI spec, the same way iOS works:

| | iOS | app-preview |
|---|---|---|
| Spec | `TogedaTest3/openapi.yaml` | `openapi/openapi.yaml` |
| Generator | swift-openapi-generator, on build | openapi-typescript, `npm run api:generate` |
| Calls | `APIClient.shared.getPostById(...)` | `api.posts.getPostById(...)` |
| Types | `Components.Schemas.PostResponseDto` | `Schemas["PostResponseDto"]`, or the alias `Post` |

- `src/lib/api/` is the server-only layer:
  - `client.ts`: base URL, timeout and middleware
  - `services/<tag>.ts`: one function per operationId
  - `index.ts`: `serviceApi()`, `publicApi()` and `userApi(req)`
  - `types.ts`: the spec aliases
- `src/lib/app-api/` is the browser's typed client for our own `/api` routes. Each route declares its response type from `app-api/types.ts` with `NextResponse.json<T>()`.

### Rules

1. **Only the server calls the backend:** route handlers, server components and, later, server actions. The browser never calls the backend directly, and `BACKEND_URL` and the service account never reach it.
   - Every file in `src/lib/api/` starts with `import "server-only"`, except `generated/` and `types.ts`. Those two hold types only, so client components may use them with `import type`.
2. **No raw fetch to the backend.** Only `client.ts` reads `env.BACKEND_URL`. ESLint allows `openapi-fetch` and `~/lib/api/generated/*` only inside `src/lib/api/`.
   - Cognito, Google OAuth, S3 and OpenStreetMap aren't in the spec and stay plain `fetch`.
3. **One service file per spec tag, and each function is named after its operationId,** like the iOS `APIClient` methods.
   - Path parameters are positional arguments. Query and body come as one object typed from `Operations[...]`.
   - Wrap only the operations the app uses, never the whole spec.
4. **Backend data types come only from the spec:** `Schemas["..."]`, or an alias in `src/lib/api/types.ts`. Never hand-write an interface for anything the backend sends or receives.
   - The Zod checks in `src/lib/schemas.ts` stay, but a schema whose output goes to the backend must `satisfies` the spec type.
   - When the spec marks a field optional, handle the missing case (`?? ""` or a conditional render). Don't use `!` or `as`.
5. **The checked-in spec is dev's for now, and the site must keep working on prod.** Multi-ticketing (the ticket endpoints and `toPayment`) and the ban/block error codes (`errorCode`, `caseId`, `AuthBlockedError`) exist only on dev, and the web app already uses them.
   - Anything that relies on a dev-only endpoint or field must stay dormant on prod. Ticket checkout, for example, appears only when the backend sends `toPayment`.
   - Once prod has these, run `/update-openapi prod` and make sure `npm run check` passes. From then on the spec is prod's again, and dev-only endpoints wait until they reach prod.
6. **Never edit `openapi/openapi.yaml` or `src/lib/api/generated/` by hand.** Regenerate them instead. `npm run check` fails if `schema.d.ts` doesn't match the YAML.

### How to add an endpoint

1. Check that it's in `openapi/openapi.yaml`. If not, refresh the spec (see rule 5 for which environment). If the endpoint is only on dev, make sure the feature stays dormant on prod.
2. Add a function named after its operationId to `src/lib/api/services/<tag>.ts`, wrapped in `unwrap("<operationId>", client.<METHOD>(...))`. For a new tag, add a new file and register it in `createTogedaApi` (`src/lib/api/index.ts`).
3. Call it from a route handler or server component. Map failures with `routeError` (`src/lib/api-helpers.ts`), and branch on `isNotFound`, `isConflict`, `isBan` or `isAccountBlocked` (`src/lib/api/errors.ts`) where the behavior differs.
4. If the UI names the type, add an alias to `src/lib/api/types.ts`.
5. If the browser calls a new route, add its response type to `src/lib/app-api/types.ts` and a function to `src/lib/app-api/index.ts`.

### Refreshing the spec

`/update-openapi [prod|dev]` downloads the live spec, regenerates the types, type-checks and reports what changed. After any manual change to the YAML, run `npm run api:generate`.

## Commands

- `npm run dev`: dev server. `.env` sets `BACKEND_URL`; override it in the shell, for example `BACKEND_URL=https://api.togeda.net npm run dev`.
- `npm run check`: spec and types in sync, then lint, then `tsc`, then the Vitest tests.
- `npm run test`: the Vitest tests only (`src/**/*.test.ts`). `server-only` is stubbed, so server modules can be tested.
- `npm run build`: production build.

## Porting iOS features

`/port-from-ios <feature or catalog slug>` rebuilds a feature of the iOS app (`/Users/borislavl/Documents/SwiftUI/TogedaTest3`) here: it checks what fits the web, writes a spec to `ios-port/<slug>/` (gitignored), waits for a go, then builds, tests and checks it in Chrome.

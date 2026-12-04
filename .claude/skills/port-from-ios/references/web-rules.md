# Web server and security rules for ported features

These rules add to `CLAUDE.md` (Backend API, rules 1–6), which always applies. This file covers what CLAUDE.md doesn't say: how a feature's data moves, what every new route must do, and the patterns already in the repo that new code must not copy.

## How data moves

```
Browser component ──eventsApi.x(…)──▶ middleware.ts (CSRF check on writes · refreshes an expiring session)
                                       ▼
                                  /api/<domain>/[id]/<action> (route handler, built with defineRoute)
                                       │ session cookie (JWT verified) → rate limit → zod
                                       ▼
                                  auth.api.<tag>.<operationId>(…) ──openapi-fetch──▶ backend
Server component ──serverApi() / serviceApi()──▶ backend (the user, or the read-only service account)
```

- **The session is in httpOnly cookies** (`togeda_at`, `togeda_rt`, `togeda_uid`; ARCHITECTURE §4). The browser never sees a token.
  - The `*Api` calls take no token: the cookie rides along with every same-origin `fetch`.
  - Never add an `Authorization` header in browser code. `src/test/architecture.test.ts` fails on one.
- **Who is signed in:**
  - in client components, `useSession()` (`status`, `user.id`, and `key`, which changes on every sign-in and sign-out; `QueryProvider` empties the tab's cache on it);
  - in server components, `getSession()` or `serverApi()`.
- **Per-user data** (my status, my tickets, my membership) is read through TanStack Query (ARCHITECTURE §5): query options in `src/lib/query/<domain>.ts` wrap the `src/lib/app-api/<domain>.ts` call (`eventsApi`, `clubsApi`, …) with `unwrap()`, keyed from `src/lib/query/keys.ts`, and enabled once `useSession()` is signed in. Example: `EventJoinProvider.tsx` (`eventStatusQuery`).
  - A page can hand per-user data to the browser with `prefetch()` and `<Prefetched>` (`src/lib/query/server.tsx`), using the same options with a server `queryFn` built on a `features/<x>/server` loader the route shares (the event and club pages, `getEventStatus`/`getClubStatus`). Prefetch only what that viewer's own route would return them: it ends up in the HTML.
  - A sheet keeps its flow state (pages, its copy of the viewer, busy flags) in its own hooks; the reads it makes itself (after an action, in a poll) use `readFresh()`.
  - Writes stay direct `*Api` calls (mutation hooks come with 2.1).
  - Use `serviceApi()` only for public data a logged-out visitor may see.
- **Never put a token in a URL, a response body or a log.**
- **The `*Api` clients never throw on HTTP errors.** It returns `{ ok, status, data }`; it throws only on a network failure. Always handle both branches, plus a `try/catch` for the network.

## Every new route handler

Built with `defineRoute` (`src/lib/http/defineRoute.ts`, ARCHITECTURE §6). `src/test/architecture.test.ts` fails on a handler that isn't. The canonical skeleton (`src/app/api/events/[eventId]/cart/fees/route.ts`):

```ts
export const POST = defineRoute({
  rateLimit: { key: "<domain>:<action>", perMinute: 30 }, // required
  auth: "user",                                            // or "none" for signing in and out
  params: eventIdParams,                                   // ~/lib/validation/params; query: …, body: … from lib/app-api/schemas/<domain>.ts
  body: ticketCartSchema,
  async handler({ api, params, body }) {
    const quote = await api.posts.getEventTicketCartFees(params.eventId, body);
    return NextResponse.json<TicketCartFeesResponse>(quote); // T declared in src/lib/app-api/types/<domain>.ts
  },
  // Let failures throw: defineRoute maps them. Catch only a case this route answers differently.
  errors: { fallback: "Couldn't price your order. Please try again.", forwardMessage: true },
});
```

Checklist (each item is mandatory unless it says otherwise):

1. **Rate limit.** Every route has one; the type requires it.
   - Pick `perMinute` from how often a real person would do it: a join is about 10, a quote re-priced on every change 30, a status read 60.
   - Costly routes stay tight: Stripe intents and seat holds, uploads, reports, emails and messages, search.
   - It counts per person when signed in, else per IP; `auth: "none"` routes always per IP.
   - The store is in memory per instance, so it slows abuse but doesn't stop it. Rule 3 is the real protection.
2. **Validate every input** with zod: path segments with `eventIdParams`, `clubIdParams` or `clubTierParams` (`src/lib/validation/params.ts`), query and body with a schema in `src/lib/app-api/schemas/<domain>.ts`:
   - Ids: the shared `id` (`z.string().min(1).max(100)`).
   - Strings: `.trim()` and a `.max()` that matches iOS's limit (`Constants/GeneralData.swift`) or the spec's `maxLength`.
   - Numbers: `z.coerce` for query values, with `.int()` and min/max bounds.
   - Enums from the spec type.
   - A schema whose output goes to the backend `satisfies z.ZodType<Schemas["X"], z.ZodTypeDef, unknown>` (see `ticketCartSchema`).
   - **URLs:** `/api/<domain>/[id]/<action>`; ids go in the path, never in the body. The person's own data goes under `/api/users/me`; `/api/auth/*` is only for signing in and out (the middleware doesn't refresh the session there).
3. **Never trust the browser** for:
   - **Amounts and prices.** The backend prices; the UI only displays what the backend returned.
   - **Identity.** The user comes from the verified token. Never take a `userId` in the body to act as.
   - **Permissions** (host, admin, member). The UI may hide an action, but the backend enforces it; the route just forwards the token.
4. **Errors.**
   - `errors.forwardMessage` is required. Make it true only when the backend's message is written for this person, as in buyer-facing payment and ticket errors. Make it false for status checks, profile data and anything that could leak internals.
   - `defineRoute` handles bans (403 with the ban's own message, always), account and device blocks (403 with `code` and `caseId`), 409 with `conflictIsSuccess` (200 `{ success: true }`), and 5xx (502).
   - Branch on **status and `code`**, never on message text. Use `isNotFound`, `isConflict`, `isBan`, `isAccountBlocked` (`src/lib/api/errors.ts`) or `err.errorCode`.
   - The browser does the same with `res.status`, `res.data.code` and `res.data.caseId` (`src/lib/app-api/errors.ts`).
5. **Typed responses.** `NextResponse.json<T>()`, with `T` added to `src/lib/app-api/types/<domain>.ts` and the call added to `src/lib/app-api/<domain>.ts`, using `q()` (`encodeURIComponent`) for every path or query value. Add the call to `src/test/api-routes.test.ts`.
6. **Send only what the UI needs.**
   - Return a `Pick<>` of the spec type, not the whole DTO, when the DTO carries other people's data or internal fields.
   - Coarsen sensitive data on the server, e.g. an exact location for someone who hasn't joined. iOS hides it in the UI; the web must not even send it.
7. **No `!` and no `as`** on backend or other outside data (CLAUDE.md rule 4). Handle optional fields with `?? ""`, `?? 0` or a conditional render; read other services' JSON with zod.
8. **Server-only helpers.** A new file under `src/lib/` that reads `env`, secrets or the backend starts with `import "server-only"`. Pure helpers shared with the browser don't, and live in plain modules (like `src/lib/format/money.ts`). Folders that are server-only as a whole, which `src/test/architecture.test.ts` checks: `src/lib/api` (except `generated/` and `types.ts`), `src/lib/auth`, `src/lib/http`, `src/features/*/server`.
9. **Bans and blocks.** If the operation can answer a ban or block, the route needs nothing extra; the browser must handle the answer:
   - `banMessage(res)` (403 `BANNED_FROM_EVENT` / `BANNED_FROM_CLUB`): show iOS's Removed state ("Removed" tile and caption), not a generic error.
   - `isAccountBlocked(res)` (403 with a `caseId` and any other code): sign the user out (`useSession().signOut()`) and explain, as iOS's `BlockedDeviceView` does.

## Every new client flow

- **Double submit:**
  - Disable the action while its request is pending, and show the processing label ("Joining…").
  - Treat 409 as done where iOS does (join).
- **Races:**
  - For live quotes, search and any request that can be superseded, debounce (300 ms is the repo standard). Then cancel the previous request through the cache (`cancelQueries`/`removeQueries` abort its signal) and ignore stale answers with a sequence counter (`features/event-join/hooks/useTicketCheckout.ts`, the live quote). A read after a change goes through `readFresh()`, which waits out a read of the same key that started earlier.
- **Holds and reservations:** release them on back, close, Escape, unmount and `pagehide`, with `keepalive: true` (`features/event-join/hooks/useSeatHold.ts`).
- **After a mutation:**
  - Update the flow's state from the response, and the cache: `setQueryData` with the fresh read (or the assumed result when it fails), or `invalidateQueries` for the keys the change touched. A paged list refreshes with `refreshPagedList()`.
  - Refresh the server-rendered page with `router.refresh()`.
  - When the backend finishes the work asynchronously (a Stripe webhook), poll the status with a bounded loop of `readFresh()` reads (`features/event-join/hooks/prepare.ts` `refreshAfterPayment`: 2 more reads, 1 s apart, as iOS).
- **Signed-out visitors:**
  - An action that needs an account opens `AuthModal`, then resumes the same action after sign-in. It must not drop the user back at the start.
  - A link-preview visitor must never see a dead button.
- **App-only pieces:**
  - When part of a feature only works in the app (push, chat, check-in by GPS for hosts, …), show the existing `StoreModal` (`src/components/app-store/StoreModal.tsx`, variants `join` / `explore` / `contact`) or a "Manage in app" state.
  - Don't half-build it.
- **User content:**
  - Render it as text. Never `dangerouslySetInnerHTML`.
  - Links found in user text open with `rel="noopener noreferrer nofollow"` and `target="_blank"`. If iOS applies its off-platform-link rules there (`Components/OffPlatformLinks/`), port those rules too.
- **URLs and deep links:** never hand-build them. Share links come from `shareUrl()`, page paths from `eventPath`/`clubPath` (`lib/links/urls.ts`), app links from `appLink()` (`lib/links/app-link.ts`); each encodes every id. A new kind of page adds its helper there.
- **localStorage:**
  - Only for harmless per-viewer preferences (remembered filters, recents, drafts of non-sensitive text).
  - Wrap every read and write in try/catch, and validate what you read back with zod.
  - Never store a token (they are httpOnly cookies since 0.2), and never store personal data you don't need.
- **Content-Security-Policy (0.4):**
  - A new third-party script, frame, image host, font or fetch target goes into `src/lib/http/csp.ts` in the same change, with a comment saying what loads it. QA reads the console for "violates the following Content Security Policy".
  - No inline `<script>`, `on*=` handler, `javascript:` URL or `eval`. A script added with `createElement` from our own code runs without a nonce (`'strict-dynamic'`).

## Dormant on prod (CLAUDE.md rule 5)

`scripts/api_map.py` says which operations and fields aren't on prod yet.

- **Gate on data.** A feature that uses them must only appear when the backend proves it supports them: a field only dev sends (as `toPayment` gates ticket checkout through `isTicketed`), or an operation's own successful answer.
- **Never gate on an env flag or a hostname check without asking.**
- **Prod must keep working.** Check that the page renders and behaves exactly as before when the field is missing (`BACKEND_URL=https://api.togeda.net npm run dev`).
- **Routes that call dev-only operations** still deploy to prod. Make sure nothing on prod calls them; their 404 must not surface as a broken UI.

## Known pre-existing issues: don't copy, flag when touched

They exist on `feature/web-app` as of 2026-12-03 (re-checked in tickets 0.1 to 0.4 and 0.8; each fixed its rows). If a port touches one, mention it in the spec and the report. Fix it only with the user's OK, as its own step. The last column is the ROADMAP ticket that fixes it.

| Issue | Where | Don't copy it as | Fixed in |
|---|---|---|---|
| `!` on outside data | `src/features/auth/hooks/usePhotoCrop.ts` | Rule 7 | 1.3 |
| WebP is an allowed upload type, but its magic bytes aren't checked for, so a WebP upload is always refused (the browser re-encodes to JPEG, so nobody hits it) | `src/app/api/uploads/presign/route.ts` | | 1.3 |
| `getServiceToken` reads Cognito's JSON with `as` | `src/lib/api/auth.ts` | Rule 7 | the next ticket that touches the service account |
| `register`, `resend` and `verify` answer with Cognito's own message text | `src/app/api/auth/*` | iOS's copy per code | 1.1 |
| The photo gallery's button has no visible keyboard focus (`focus:outline-none`, no ring) | `src/components/entity/ImageGallery.tsx` | `focus-visible:ring-2 focus-visible:ring-focus` | 3.1 |
| Exact coordinates sent to the browser for ask-to-join events | `src/app/(main)/event/[eventId]/page.tsx`, `src/app/(main)/club/[clubId]/page.tsx` → `src/components/entity/LocationMap.tsx` | Rule 6 | 3.1 |
| The register screen asks for the browser's position as it opens (no user action) and sends it to `nominatim.openstreetmap.org` from the browser | `src/features/auth/hooks/useCityAutocomplete.ts` | Geolocation only after a user action; place lookups through `features/places`. Its origin is in the CSP's `connect-src` until then: remove it there too | 1.4, 1.5 |

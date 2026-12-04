# Web server and security rules for ported features

These rules add to `CLAUDE.md` (Backend API, rules 1–6), which always applies. This file covers what CLAUDE.md doesn't say: how a feature's data moves, what every new route must do, and the patterns already in the repo that new code must not copy.

## How data moves

```
Browser component ──eventsApi.x(token, …)──▶ /api/<route> (route handler)
                                              │ userApi(req): verifies the Cognito JWT (JWKS)
                                              ▼
                                         auth.api.<tag>.<operationId>(…) ──openapi-fetch──▶ backend
Server component (public page) ──serviceApi().<tag>.<operationId>(…)──▶ backend (read-only service account)
```

- **No server session.** Server components never know who is viewing.
  - Anything per-user (my status, my tickets, my membership) is fetched in the browser through the clients in `src/lib/app-api/<domain>.ts` (`eventsApi`, `clubsApi`, `participationApi`, `authApi`, `uploadsApi`), after `useAuth()` has a token. Examples: `EventJoinProvider.tsx`, `UserBadge.tsx`.
  - Use `serviceApi()` only for public data a logged-out visitor may see.
- **The token** is `useAuth().token`, held in localStorage. It is passed explicitly as the first argument of each `*Api.*` call, which sends it as `Authorization: Bearer`. Never read the token in a server component, and never put it in a URL.
- **The `*Api` clients never throw on HTTP errors.** It returns `{ ok, status, data }`; it throws only on a network failure. Always handle both branches, plus a `try/catch` for the network.

## Every new route handler

The canonical skeleton (`src/app/api/join/route.ts`), with the extra rate-limit step that new routes must have:

```ts
export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "<feature>:<action>", 20); // first, before any work
  if (limited) return limited;

  const auth = await userApi(req);                          // 401 when the token is missing or invalid
  if (auth.error) return auth.error;

  const parsed = await parseBody(req, someSchema);          // or parseParams(new URL(req.url).searchParams, schema)
  if (parsed.error) return parsed.error;                    // 400 { error }

  try {
    const result = await auth.api.posts.someOperationId(parsed.data.postId, body);
    return NextResponse.json<SomeResponse>(pick(result));   // T declared in src/lib/app-api/types/<domain>.ts
  } catch (err) {
    if (isConflict(err)) return NextResponse.json<SuccessResponse>({ success: true }, { status: 409 }); // only when iOS treats 409 as done
    return routeError(err, "Couldn't <do the thing>", { forwardMessage: <true only if the backend's text is meant for this user> });
  }
}
```

Checklist (each item is mandatory unless it says otherwise):

1. **Rate limit.** Every route that changes data, and every route that costs something, calls `rateLimit(req, "<feature>:<action>", n)` first.
   - Costly routes: Stripe intents and seat holds, uploads, reports, emails and messages, search.
   - Pick `n` per minute from how often a real person would do it (a join is about 10, a search keystroke about 60).
   - Plain reads of public data may skip it. Say so in the spec.
   - The limiter is in-memory per instance and keys on the first `x-forwarded-for` entry, so it slows abuse but doesn't stop it. Rule 3 is the real protection.
2. **Validate every input** with a zod schema in `src/lib/app-api/schemas/<domain>.ts` (shared id params in `src/lib/validation/params.ts`):
   - Ids: `z.string().min(1).max(100)`.
   - Strings: `.trim()` and a `.max()` that matches iOS's limit (`Constants/GeneralData.swift`) or the spec's `maxLength`.
   - Numbers: `z.coerce` for query values, with `.int()` and min/max bounds.
   - Enums from the spec type.
   - A schema whose output goes to the backend `satisfies z.ZodType<Schemas["X"], z.ZodTypeDef, unknown>` (see `ticketCartSchema`).
3. **Never trust the browser** for:
   - **Amounts and prices.** The backend prices; the UI only displays what the backend returned.
   - **Identity.** The user comes from the verified token. Never take a `userId` in the body to act as.
   - **Permissions** (host, admin, member). The UI may hide an action, but the backend enforces it; the route just forwards the token.
4. **Errors.**
   - Every failure goes through `routeError(err, fallback, { forwardMessage })`.
     - Forward the backend message only when it is written for this user, as in buyer-facing payment and ticket errors.
     - Use `forwardMessage: false` for status checks, profile data and anything that could leak internals.
   - Branch on **status and `code`**, never on message text. Use `isNotFound`, `isConflict`, `isBan`, `isAccountBlocked` (`src/lib/api/errors.ts`) or `err.errorCode`.
   - The browser does the same with `res.status` and `res.data.code`.
5. **Typed responses.** `NextResponse.json<T>()`, with `T` added to `src/lib/app-api/types/<domain>.ts` and the call added to `src/lib/app-api/<domain>.ts`, using `q()` (`encodeURIComponent`) for every path or query value.
6. **Send only what the UI needs.**
   - Return a `Pick<>` of the spec type, not the whole DTO, when the DTO carries other people's data or internal fields.
   - Coarsen sensitive data on the server, e.g. an exact location for someone who hasn't joined. iOS hides it in the UI; the web must not even send it.
7. **No `!` and no `as`** on backend data (CLAUDE.md rule 4). Handle optional fields with `?? ""`, `?? 0` or a conditional render.
8. **Server-only helpers.** A new file under `src/lib/` that reads `env`, secrets or the backend starts with `import "server-only"`. Pure helpers shared with the browser don't, and live in plain modules (like `src/lib/format/money.ts`). Folders that are server-only as a whole: `src/lib/api`, `src/lib/auth`, `src/lib/http`, `src/lib/config`, `src/features/*/server`.
9. **Bans and blocks.** If the operation can answer a ban or block:
   - `isBan` (403 `BANNED_FROM_EVENT` / `BANNED_FROM_CLUB`): show iOS's Removed state ("Removed" tile and caption), not a generic error.
   - `isAccountBlocked` (403 with `caseId` and `errorCode` `ACCOUNT_BANNED` / `DEVICE_BLOCKED`): sign the user out (`useAuth().logout()`) and explain, as iOS's `BlockedDeviceView` does.

## Every new client flow

- **Double submit:**
  - Disable the action while its request is pending, and show the processing label ("Joining…").
  - Treat 409 as done where iOS does (join).
- **Races:**
  - For live quotes, search and any request that can be superseded, debounce (300 ms is the repo standard). Then abort the previous request with `AbortController` and ignore stale answers with a sequence counter (`features/event-join/hooks/useTicketCheckout.ts`, the live quote).
- **Holds and reservations:** release them on back, close, Escape, unmount and `pagehide`, with `keepalive: true` (`features/event-join/components/EventJoinSheet.tsx` `releaseHold`).
- **After a mutation:**
  - Update local state from the response.
  - Refresh the server-rendered page with `router.refresh()`.
  - When the backend finishes the work asynchronously (a Stripe webhook), poll the status with a bounded loop (`features/event-join/hooks/prepare.ts` `refreshAfterPayment`: 2 more reads, 1 s apart, as iOS).
- **Signed-out visitors:**
  - An action that needs an account opens `AuthModal`, then resumes the same action after sign-in. It must not drop the user back at the start.
  - A link-preview visitor must never see a dead button.
- **App-only pieces:**
  - When part of a feature only works in the app (push, chat, check-in by GPS for hosts, …), show the existing `StoreModal` (`src/components/app-store/StoreModal.tsx`, variants `join` / `explore` / `contact`) or a "Manage in app" state.
  - Don't half-build it.
- **User content:**
  - Render it as text. Never `dangerouslySetInnerHTML`.
  - Links found in user text open with `rel="noopener noreferrer nofollow"` and `target="_blank"`. If iOS applies its off-platform-link rules there (`Components/OffPlatformLinks/`), port those rules too.
- **URLs and deep links:** build them with `encodeURIComponent` for every id. Share links follow iOS's `https://app.togeda.net/in-app/<kind>?id=` shape.
- **localStorage:**
  - Only for harmless per-viewer preferences (remembered filters, recents, drafts of non-sensitive text).
  - Wrap every read and write in try/catch, and validate what you read back with zod.
  - Never store tokens other than the existing `togeda_token`, and never store personal data you don't need.

## Dormant on prod (CLAUDE.md rule 5)

`scripts/api_map.py` says which operations and fields aren't on prod yet.

- **Gate on data.** A feature that uses them must only appear when the backend proves it supports them: a field only dev sends (as `toPayment` gates ticket checkout through `isTicketed`), or an operation's own successful answer.
- **Never gate on an env flag or a hostname check without asking.**
- **Prod must keep working.** Check that the page renders and behaves exactly as before when the field is missing (`BACKEND_URL=https://api.togeda.net npm run dev`).
- **Routes that call dev-only operations** still deploy to prod. Make sure nothing on prod calls them; their 404 must not surface as a broken UI.

## Known pre-existing issues: don't copy, flag when touched

They exist on `feature/web-app` as of 2026-12-03 (re-checked in ticket 0.1). If a port touches one, mention it in the spec and the report. Fix it only with the user's OK, as its own step. The last column is the ROADMAP ticket that fixes it.

| Issue | Where | Don't copy it as | Fixed in |
|---|---|---|---|
| Logout doesn't delete the refresh cookie: it is set with `path: "/api/auth"`, but `cookies.delete("togeda_refresh")` sends `Path=/` | `src/app/api/auth/logout/route.ts:6`, `src/app/api/auth/refresh/route.ts:41` | Delete cookies with the same `path` they were set with | 0.2 |
| Verify's auto-login sets no refresh cookie | `src/app/api/auth/verify/route.ts:28-37` | | 0.2 |
| The access token lives in localStorage (`togeda_token`) and is passed to every `*Api` call | `src/lib/session/AuthContext.tsx`, `src/features/auth/components/AuthModal.tsx` | httpOnly cookies (ARCHITECTURE §4) | 0.2 |
| `/auth/callback` accepts any `#access_token` (dead implicit-flow page) | `src/app/auth/callback/page.tsx` | Never accept tokens from a URL | 0.2 |
| JWT check verifies the issuer only (no `token_use` / `client_id`) | `src/lib/auth/verify-jwt.ts` | | 0.2 |
| Server-side `isBan` / `isAccountBlocked` never called (the browser reads `code` through `src/lib/app-api/errors.ts` instead) | `src/lib/api/errors.ts` | Handle them (rule 9) | 0.3 |
| No rate limit on `upload/presign`, `auth/google`, `auth/profile`, `auth/me`, `auth/logout` | `src/app/api/**` | Rule 1 | 0.3 |
| `as string` and `!` on outside data | `src/app/api/upload/presign/route.ts:25-26`, `src/lib/auth/cognito.ts:12,28-29`, `src/lib/auth/verify-jwt.ts`, `src/lib/session/AuthContext.tsx`, `src/features/auth/hooks/usePhotoCrop.ts` | Rule 7 | 0.2, 0.3, 1.3 |
| An id put into the Android deep link without encoding | `src/components/app-store/AppRedirect.tsx:62` | `encodeURIComponent` | 0.8 |
| Exact coordinates sent to the browser for ask-to-join events | `src/app/event/page.tsx`, `src/app/club/page.tsx` → `src/components/entity/LocationMap.tsx` | Rule 6 | 3.1 |
| The register screen asks for the browser's position as it opens (no user action) and sends it to `nominatim.openstreetmap.org` from the browser | `src/features/auth/hooks/useCityAutocomplete.ts` | Geolocation only after a user action; place lookups through `features/places` | 1.4, 1.5 |
| No security headers (CSP, HSTS, frame-ancestors, nosniff, Referrer-Policy) | `next.config.js` | | 0.4 |
| No `generateMetadata` / Open Graph on public pages; `/favicon.ico` missing | `src/app/event/page.tsx`, `src/app/club/page.tsx`, `src/app/layout.tsx` | New public pages get `generateMetadata` | 0.8 |

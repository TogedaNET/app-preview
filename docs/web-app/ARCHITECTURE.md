# Togeda web app: architecture

The goal is to bring the whole iOS app to the web, so people can use Togeda on a phone browser and on a desktop. On a phone it should feel like the app, with a bottom tab bar, sheets and the same flows. On a desktop it should be a proper desktop site, not a stretched phone column.

- **iOS is the reference for behaviour.** Port its rules, limits, states, copy and edge cases exactly.
- **The web decides look and flow.** Use web navigation, mouse, keyboard and touch, and web security.
- **The plan:** stages and tickets are in [`ROADMAP.md`](ROADMAP.md).
- **Day-to-day rules** are in the root `CLAUDE.md`.
- **The per-ticket procedure** is the `/port-from-ios` skill.

Decided with the user on 2026-12-03, on branch `feature/web-app`. iOS was mapped at `86c803e`.

## 1. Decisions

| Topic | Decision | What it means |
|---|---|---|
| Session | **httpOnly cookie session** | Access and refresh tokens live in httpOnly, Secure, SameSite=Lax cookies. JavaScript never sees them (realtime is the one exception, below). Server pages know who is signed in, so signed-in pages render with data. CSRF is blocked by an Origin check. |
| Look | **Dark-only, Geist**, as today | iOS styling translated to the web's dark palette. Colors come from semantic tokens (§8), which leaves room for a light theme later. Nobody has asked for one, so don't build it. |
| URLs | **Path segments**, and **`/in-app/*` keeps working** | Pages live at `/event/[eventId]`, `/club/[clubId]`, `/user/[userId]` and so on. Share links stay `https://app.togeda.net/in-app/<kind>?id=`: the iOS app opens them if installed (the AASA claims `/in-app/*`), otherwise the web renders the page at that URL. Legacy `/event?id=` and `/club?id=` redirect. |
| Client data | **TanStack Query** | One cache for lists, paging, optimistic updates, polling and refetch on focus. Server pages prefetch and hydrate it. |
| Realtime | **Direct STOMP socket with a short-lived token** | The chat page asks `/api/realtime/token` for the access token, keeps it in memory only, and connects to `wss://api.togeda.net/ws` with it in the STOMP CONNECT frame, as iOS does. This is the one written exception to "only the server calls the backend". |
| Signed out | **Event and club pages only** | They stay public, read through the service account. Everything else needs an account. A signed-out visitor at `/` sees a welcome page, and shared user links ask them to sign in. |
| Sign-in methods | Email, Google, **and Apple** | Apple needs a Services ID and a backend change (`backend-tickets/`). |
| Rollout | **Launch at full parity** | Everything builds on `feature/web-app`, with `develop` merged in regularly, and goes live once at the end. |
| Desktop navigation | **Left sidebar** | Labeled sidebar ≥1024 px, icon rail 768–1023 px, iOS bottom tab bar below 768 px. Right rail on wide screens. |
| Native app promotion | **Gentle banner only** | A dismissible "Get the app" banner on phones, hidden for 30 days after it's closed. `StoreModal` stays only for what the web can't do. |
| Maps | **Google Maps JS + Places** | The map tab, the location picker and city search. Clustering with `@googlemaps/markerclusterer`. |
| Push | **Web Push in the launch stage** | It needs a service worker plus a backend ticket (subscriptions, VAPID). Until then, badges update while a tab is open. |
| Additions now | **Installable PWA only** | Manifest, icons and theme colour. Sentry, a Redis rate-limit store and Playwright are decided at the launch-readiness stage (8). |
| Staff admin tools | **App only** | The web hides every ADMINISTRATOR section. |
| Docs | `docs/web-app/` in git | Per-ticket specs stay in `ios-port/` and web backend tickets in `backend-tickets/` (both gitignored). |
| Workflow | **Ticket by ticket, with a go** | One `/port-from-ios` run per ticket on `web/<n.m>-<slug>` off `feature/web-app`, then a PR into it. |

## 2. How a request flows

```
Browser
 ├─ client component ─ TanStack Query hook (features/<x>/hooks)
 │     └─ eventsApi.<call>() (lib/app-api/<domain>.ts) ── fetch /api/... (same origin; the session cookies ride along)
 │                              │
 │                     middleware.ts: CSRF Origin check · refresh the access token when it's near expiry
 │                              │
 │                     route handler (app/api/**, built with defineRoute):
 │                       rate limit → session from cookies → zod input → backend call → minimal JSON
 │                              │
 │                     lib/api services ── openapi-fetch ──▶ Togeda backend (Bearer = the user's token)
 │
 └─ realtime (exception) ─ GET /api/realtime/token ─▶ token held in memory
       └─ @stomp/stompjs ── wss://api.togeda.net/ws (Authorization in the CONNECT frame)
             └─ events update the TanStack Query cache

Server
 └─ page.tsx (server component)
       getSession() (cookies, JWT verified, React cache())
       └─ features/<x>/server loader → serverApi() (the user, or the service account for public pages)
             └─ prefetch into a QueryClient → <HydrationBoundary> → client components start with data
```

**Who calls what:**
- Server components and route handlers call the backend through `lib/api` only.
- The browser calls our `/api` routes only, plus the realtime socket, S3 presigned PUTs, Stripe, Google and Apple.
- Nothing per-user is cached in a shared cache. Per-user pages are dynamic, and route responses carrying user data send `Cache-Control: private, no-store`.

## 3. Folder structure

The rule: `app/` holds **routing only**. Pages and route handlers are thin: they check access, load data and compose feature components. Domain code lives in `features/`; shared UI and infrastructure live below them.

```
src/
├─ app/                              ROUTES ONLY (page, layout, loading, error, not-found, route)
│  ├─ layout.tsx                     <html>, Geist, providers: Query, Session, Toast · CSP nonce
│  ├─ manifest.ts · robots.ts · sitemap.ts · icon.png · apple-icon.png
│  ├─ (main)/                        App shell: bottom tabs < md · icon rail md · sidebar ≥ lg
│  │  ├─ layout.tsx                  <AppShell>
│  │  ├─ page.tsx                    /            signed in: Home feed · signed out: Welcome
│  │  ├─ map/                        /map
│  │  ├─ search/                     /search
│  │  ├─ notifications/              /notifications
│  │  ├─ messages/                   /messages    (two panes ≥ lg)
│  │  │  ├─ archived/ · new/ · new-group/
│  │  │  └─ [chatId]/                /messages/:chatId · info/ (participants, settings) · edit/
│  │  ├─ event/[eventId]/            /event/:id   public page + signed-in parity
│  │  │  └─ participants/ · requests/ · waitlist/ · bans/ · review/ · edit/ · tickets/
│  │  ├─ club/[clubId]/              /club/:id    public page + signed-in parity
│  │  │  ├─ members/ · requests/ · bans/ · events/ · edit/
│  │  │  └─ tiers/[tierId]/ subscribe/ · accept-price-change/
│  │  ├─ user/[userId]/              /user/:id    another person's profile
│  │  │  └─ friends/ · events/ · clubs/ · reviews/      (also used for your own lists)
│  │  ├─ profile/                    /profile     your profile tab · edit/ · friend-requests/
│  │  └─ settings/                   /settings    menu · saved/ · memberships/ · wallet/ · privacy/
│  │                                              blocked/ · password/ · delete-account/
│  ├─ (focus)/                       Full-screen tasks: no tab bar, a close button
│  │  └─ create/ event/ · club/      /create/event · /create/club (?draft, ?recreate=, ?club=)
│  ├─ (auth)/                        Centered card, no shell. A signed-in visitor is sent on.
│  │  └─ login/ · register/ · verify/ · forgot-password/ · onboarding/
│  ├─ blocked/                       /blocked     account or device block cover + appeal
│  ├─ in-app/                        Universal-link targets (AASA claims /in-app/*). They render the
│  │  ├─ event/ · club/ · user/      same page in place, with a canonical link to the path URL.
│  │  └─ club/[clubId]/tiers/[tierId]/ subscribe/ · accept-price-change/
│  └─ api/                           BFF route handlers, by domain (each built with defineRoute)
│     └─ auth/ · realtime/ · events/ · clubs/ · users/ · chat/ · notifications/ · payments/
│        uploads/ · search/ · reports/ · config/
│
├─ features/                         ONE FOLDER PER DOMAIN (each has a README with its scope)
│  └─ <feature>/
│     ├─ components/                 UI for this domain (server or client)
│     ├─ hooks/                      TanStack queries/mutations and local UI state
│     ├─ logic/                      pure TS ported from iOS + *.test.ts (no React, no server)
│     └─ server/                     "server-only": page loaders, DTO → view mapping
│
├─ components/                       SHARED UI (never imports from features/)
│  ├─ ui/                            primitives: Button, Sheet, ConfirmDialog, Menu, Field, Tabs, Avatar,
│  │                                 Pill, Banner, Toast, Skeleton, Spinner, Icon, EmptyState, Switch…
│  ├─ layout/                        AppShell, BottomTabBar, IconRail, Sidebar, RightRail, TopBar,
│  │                                 PageContainer, BackButton
│  ├─ app-store/                     the native app from the web: StoreModal, AppRedirect, GetTheAppBanner
│  ├─ lists/                         InfiniteList, PersonRow, PeopleList, ListSkeleton, SearchField
│  ├─ entity/                        what event, club and user pages share: ImageGallery, HostRow,
│  │                                 InfoRow, ParticipantScroller, LocationMap, ExpandableText, InterestChips
│  └─ states/                        full-page states: NotFound, ErrorState, Offline, ServerError
│
├─ lib/                              INFRASTRUCTURE (no React except query/ and session/)
│  ├─ api/                           backend client (server-only): client, services/<tag>.ts, types.ts
│  ├─ app-api/                       the route contract: core call(), <domain>.ts clients (eventsApi, clubsApi,
│  │                                 participationApi, authApi, uploadsApi), types/<domain>.ts,
│  │                                 schemas/<domain>.ts (zod the routes validate with), errors.ts
│  ├─ session/                       the client session: SessionProvider/useSession (who, never a token)
│  ├─ auth/                          server-only: cookies, session (getSession), refresh, verify-jwt, cognito
│  ├─ http/                          server-only: csrf, rate-limit (+ store), route-helpers (validate, routeError), defineRoute
│  ├─ query/                         QueryClient factory, query key factory, prefetch/hydrate helpers
│  ├─ format/                        money, dates, numbers (K/M/B), text
│  ├─ links/                         /in-app share URLs, deep links, calendar links, safe returnTo
│  ├─ config/                        /app/config (off-platform list, device blocking), cached
│  ├─ storage/                       safe localStorage with zod read-back
│  └─ validation/                    shared zod primitives: id params, trimmed text, coordinates
├─ hooks/                            cross-feature hooks: useMediaQuery, useDebouncedValue,
│                                    useIntersection, useOnline, useVisibility, useMounted
├─ styles/globals.css                Tailwind v4 @theme tokens (§8)
├─ middleware.ts                     Node runtime: CSRF · session refresh · route protection · security headers (0.4)
└─ env.js
```

### The feature slices

| Slice | Owns | Stage |
|---|---|---|
| `auth` | sign-in, register, verify, forgot password, Google, Apple, the "sign in to continue" gate (the session itself is `lib/session`) | 1 |
| `onboarding` | profile completion steps → `addBasicInfo` | 1 |
| `account-block` | blocked cover, appeal, block-case handling | 1 |
| `media` | photo picker, cropper, resize/re-encode, presigned upload, image viewer | 1 |
| `places` | Google Maps/Places loader, city search, place search, reverse geocode, map location picker | 1–2 |
| `profile` | your profile, others' profiles, edit profile, badges, profile lists | 1 |
| `settings` | settings menu, privacy, blocked users, password, saved, delete account, legal links | 1 |
| `feed` | Home feeds (events, clubs, friends' activity), cards, filters, feed location | 2 |
| `search` | search across events, people and clubs, plus recents | 2 |
| `map` | map tab, tile cache, preview carousel or side list | 2 |
| `sharing` | share sheet, share into chats, /in-app links, Web Share (StoreModal and the Get-the-app banner are `components/app-store`) | 2 |
| `reports` | report sheets for events, clubs, users and messages, with evidence | 2 |
| `links` | off-platform link rules, guarded rich text, description editor with links | 0–5 |
| `events` | event page, info rows, participant lists, host tools, check-in | 3 |
| `event-join` | the event join sheet, welcome sheet, arrival check *(exists)* | 3 |
| `tickets` | ticket logic, buyer cart pieces, host ticket and promo-code editors, participants' tickets | 3–5 |
| `moderation` | remove and ban, banned lists, removed notices (events and clubs) | 3–4 |
| `reviews` | rating flow after an event, user reviews | 3 |
| `clubs` | club page, members, requests, club events | 4 |
| `club-membership` | club join sheet, tiers, tier manager, price change, my memberships *(exists)* | 4 |
| `payments` | Stripe Elements checkout, SetupIntent card update, hold release *(exists in parts)* | 0–3 |
| `wallet` | Stripe Connect status and onboarding | 5 |
| `event-editor` | create and edit event, drafts, recreate | 5 |
| `club-editor` | create and edit club, the membership tier editor | 5 |
| `friends` | friends lists, requests and actions, mutuals | 6 |
| `notifications` | notification list, typed rows, unread badge | 6 |
| `realtime` | STOMP client, token handoff, events → cache, reconnect and catch-up | 7 |
| `chat` | inbox, chat room, composer, albums, pins, polls, share requests, group chats | 7 |

### Import rules

Checked on every `npm run check` by `src/test/architecture.test.ts` (layers, `server/` access, slice cycles, emptied paths) and in the editor by ESLint `no-restricted-imports`.


- `app/` → `features/`, `components/`, `lib/`, `hooks/`.
- `features/<x>/` → `components/`, `lib/`, `hooks/`, and other features' `components/`, `hooks/`, `logic/`.
  - Never another feature's `server/` internals.
  - No cycles. When two features need each other, move the shared piece down into `components/` or `lib/`.
- `components/` → `lib/`, `hooks/`. Never `features/`.
- `hooks/` → `lib/`.
- `lib/` → `lib/` only.
- Server-only code is `features/*/server/`, `lib/api|auth|http|config`, and `middleware.ts`. It starts with `import "server-only"`. The middleware runs on Next's Node runtime (stable in 15.5), so it needs no marker and may import those folders.
- Client code takes backend types only with `import type` from `~/lib/api/types`.
- Route input schemas are part of the route contract, so they live in `lib/app-api/schemas/`, not in a slice: the request types derive from them and `lib/` may not import a slice. Form-only rules go in the slice's `logic/`.
- No barrel `index.ts` files: they blur the client/server boundary and defeat tree-shaking. Import by path.

## 4. Session and auth

Built in Stage 0.2, `session-cookies` (spec and decisions: `ios-port/session-cookies/SPEC.md`).

**Cookies.** All are httpOnly, `SameSite=Lax` and `Path=/`, with no `Domain`. In production they are also Secure, with a `__Host-` prefix. Safari won't keep Secure cookies on `http://localhost`, so dev uses plain names. The name set follows `NODE_ENV`, never the request. `lib/auth/cookies.ts` owns the names and attributes, and clears with the same ones it sets.

| Cookie | Holds | Lifetime |
|---|---|---|
| `togeda_at` | Cognito access token | the token's `exp`: 24 h on this pool (measured 2026-12-03), so a copied access token outlives a sign-out by up to a day, as on iOS |
| `togeda_rt` | Cognito refresh token | 400 days, the browser cap: Cognito decides when it really ends, as on iOS (decided 2026-12-03) |
| `togeda_uid` | Cognito username, needed for the SECRET_HASH on refresh | same as `togeda_rt` |

**Sign-in and refresh go to Cognito directly** (`USER_PASSWORD_AUTH`, `REFRESH_TOKEN_AUTH`, the web's own app client), as before 0.2. Google goes through the backend's `googleSignIn`, whose tokens come from the same app client (checked in 0.2 QA), so one refresh path serves both. iOS uses the backend's `/cognito/login` and `/cognito/refreshToken` instead, which also check for bans there. The web moves to them in 1.1, once B7 lands (decided 2026-12-03).

**`middleware.ts`, on every matched request** (Node runtime: SECRET_HASH needs `node:crypto`):
1. **CSRF:** every `/api` request that isn't GET, HEAD or OPTIONS needs an `Origin` whose host equals `x-forwarded-host ?? host`, or, with no `Origin`, `Sec-Fetch-Site: same-origin`. Anything else is a 403 (`lib/http/csrf.ts`).
   - The host comes from the headers because `req.nextUrl.host` is the server's own bind address.
   - GET routes never change data.
2. **Refresh:** when `togeda_at` is missing, invalid or expires within 2 minutes and `togeda_rt` exists (not on `/api/auth/*`), it refreshes with Cognito (`lib/auth/refresh.ts`).
   - Concurrent requests share one call. A malformed cookie, or more than 10 attempts per IP per minute, means no call.
   - The new token is verified, and its username must match `togeda_uid`.
   - **Success:** the new cookie goes on the response, and on the request, so this same page or route sees it.
   - **Refusal:** all three cookies are cleared.
   - **Network failure:** the cookies stay.
3. **Signed-in paths:** a signed-out request to one redirects to `/login?returnTo=<path>`, with `returnTo` from `lib/links/returnTo.ts` (`safeReturnTo`: a same-origin relative path, never a full URL). The list is empty until the first signed-in-only page.
4. **CSP:** it makes a nonce and sets the Content-Security-Policy on the request (for Next.js) and on every response it returns, its own 403 and 307 included (§7). The fixed security headers come from `next.config.js`.

**Server side:**
- `getSession()` (`lib/auth/session.ts`) reads the cookie and verifies the JWT, and is wrapped in React `cache()`.
  - The JWKS is cached.
  - It checks RS256, issuer, `exp`, `token_use=access` and `client_id`.
- `lib/api/index.ts` builds `serverApi()` from it, for server components: the backend acting as the user, or as the service account for a signed-out visitor. It lives in `lib/api`, not `lib/auth`, because `lib/api` already imports `lib/auth`.
- Route handlers get the session and the backend acting as the user from `defineRoute` (§6), which reads the access-token cookie with `readSession()`.

**Profile completeness:** `(main)/layout.tsx` checks `hasBasicInfo` (cached per request). A signed-in user with no profile goes to `/onboarding`, matching iOS's `authenticatedNoInformation`.

**Browser side:**
- `SessionProvider` gets the signed-in user from the root layout and never holds a token.
  - In 0.2 the user is `{ id }`, the Cognito `username` claim. Name and photo still come from `/api/users/me`; the (main) layout supplies them later.
- `useSession()` gives `status`, `user`, `key`, `signedIn(user)` and `signOut()`.
  - `key` changes on every sign-in and sign-out, and per-user fetches key on it.
- It is seeded once from the server, then changed only by `signedIn`, `signOut`, or a 401 from any route (`SESSION_ENDED_EVENT` in `lib/app-api/core.ts`).
  - It deliberately doesn't follow later server renders. The sign-in modal's About-you step has the cookie already, but counts as signed in only once the profile is saved.
- Signing in posts to `/api/auth/*`, which sets the cookies and answers `{ success, user }`. The client calls `signedIn(user)`, which also runs `router.refresh()`.

**Sign-out:** `useSession().signOut()` flips to signed out at once, then calls `POST /api/auth/logout`.
- The route revokes the refresh token with Cognito (`RevokeToken`, best effort) and clears every session cookie with the same attributes it was set with.
- The client clears per-user localStorage (filters, recents, drafts, once they exist), as iOS's `clearSession` does. iOS doesn't revoke the refresh token.

**Retired at launch (decided 2026-12-03):**
- The pre-0.2 localStorage keys are deleted on load. The old `togeda_refresh` cookie (`Path=/api/auth`) is deleted by the next sign-in or sign-out, the only responses whose requests carry it. People signed in on the old site sign in once more.
- The verify screen no longer reopens after a reload: login answers "not confirmed" and leads back to it.

**Blocks:**
- Any backend 403 with a `caseId` and an `errorCode` other than `BANNED_FROM_EVENT`/`BANNED_FROM_CLUB` is an account or device block.
- The route answers `{ code, caseId }`. The client signs out and goes to `/blocked`, which shows the case and the appeal form, as iOS's `BlockedDeviceView` does.
- Event and club bans show the Removed state in place.

## 5. Data layer

**Server pages** load through `features/<x>/server/*` loaders. Each loader:
- calls `serverApi()`,
- shapes the DTO for the view, dropping what the viewer may not see (for example, an exact location for someone who hasn't joined),
- prefetches into a request-scoped `QueryClient` and hands it down with `<HydrationBoundary>`.

Independent loads go through `Promise.all`. A loader used by both `generateMetadata` and the page is wrapped in `cache()`.

**Client hooks** live in `features/<x>/hooks/`, one per query or mutation, using `queryOptions()` and keys from `lib/query/keys.ts`:

```ts
export const eventKeys = {
  all: ["events"] as const,
  detail: (id: string) => [...eventKeys.all, "detail", id] as const,
  participants: (id: string, tab: "all" | "mutual") => [...eventKeys.all, id, "participants", tab] as const,
};
```

| Behaviour | How |
|---|---|
| Defaults | `staleTime` 30 s, `refetchOnWindowFocus` on (iOS refreshes on foreground), `retry` 1 for reads and 0 for writes. |
| Paging | `useInfiniteQuery` through `usePagedList`, the port of iOS `PagedListViewModel`: dedupe by id, keep rows until page 0 answers, drop stale replies. Same page sizes as iOS. |
| Mutations | Optimistic where iOS is (like, save, pin, vote, archive), rolled back on error with iOS's message, then invalidate the keys the change touches. |
| Polling | Only where realtime doesn't reach: unread counts before Stage 7, and payment webhook waits (bounded, as iOS: event 2 × 1 s, club 4 tries). |
| Races | Search and live quotes debounce, abort the previous request through the query signal, and ignore stale replies. |

`lib/app-api` is the typed `fetch` to our routes, one client per domain (`eventsApi`, `clubsApi`, …). It returns `{ ok, status, data }`, never throws on HTTP errors, and takes no token argument: the session cookie rides along. Hooks turn `!ok` into a thrown `AppApiError` so TanStack Query sees the failure.

## 6. Route handlers: `defineRoute`

Every handler is built with one helper (`lib/http/defineRoute.ts`, Stage 0.3), so the security steps can't be forgotten. `src/test/architecture.test.ts` fails on a route handler that isn't.

```ts
// src/app/api/events/[eventId]/join/route.ts
export const POST = defineRoute({
  rateLimit: { key: "events:join", perMinute: 10 },    // required on every route
  auth: "user",                                        // "user" | "none"
  params: eventIdParams,                               // and/or query: …, body: … (zod)
  async handler({ api, params }) {
    await api.posts.tryToJoinPost(params.eventId);
    return NextResponse.json<SuccessResponse>({ success: true }); // T from lib/app-api/types/<domain>.ts
  },
  errors: { fallback: "Couldn't join the event. Please try again.", forwardMessage: true, conflictIsSuccess: true },
});
```

It does, in order:
1. **Session** (`auth: "user"`): the access-token cookie, verified locally. The pool's keys are cached, and jose refetches them at most every 30 s, so this costs no network call.
2. **Rate limit**, keyed by the person when step 1 found one, else by IP. `auth: "none"` routes (signing in and out) always key by IP, so collecting sessions can't buy more password guesses. 429 `{ error }` over the limit. The store sits behind an interface (`RateLimitStore` in `lib/http/rate-limit.ts`), so Redis (8.3) replaces memory in one line.
3. **401** `{ error: "Unauthorized" }` when the route needs a session and there is none.
4. **zod** on the path segments, the query and the JSON body: 400 `{ error }`.
5. **The handler.** It gets `{ req, api, user, params, query, body }`. It may catch a case of its own and lets the rest throw.
6. **Error mapping** (`routeError` in `lib/http/route-helpers.ts`):
   - a club or event ban (`isBan`): 403 with the backend's message, whatever `forwardMessage` says, as iOS's `AppError.banMessage`;
   - an account or device block (`isAccountBlocked`): 403 `{ code, caseId }`;
   - a 409 on a route with `conflictIsSuccess`: 200 `{ success: true }`;
   - any other backend error: its status (5xx becomes 502), `{ error, code }`, the backend's message only when `forwardMessage` is true;
   - anything else: 500 with the fallback, and one log line with the route key and the error's name.
7. **`Cache-Control: private, no-store`** on every answer.

`auth: "service"` (the read-only service account) is added when a route first needs it.

**URLs:** `/api/<domain>/[id]/<action>`, for example `/api/events/[eventId]/cart/fees` and `/api/clubs/[clubId]/tiers/[tierId]/fees`. The signed-in person's own data is under `/api/users/me`. `/api/auth/*` is only for signing in and out, because the middleware doesn't refresh the session there. The `*Api` clients in `lib/app-api` build the paths; `src/test/api-routes.test.ts` checks that each client call reaches a route with the method it exports.

## 7. Security

The rules live in `CLAUDE.md` § Security. Stage 0 builds:
- the cookie session, CSRF check and rate limits above;
- security headers on every response (0.4, spec `ios-port/security-headers/SPEC.md`).

| Header | Value | Set by |
|---|---|---|
| `Content-Security-Policy` | Nonce-based, below | `middleware.ts`, from `lib/http/csp.ts` |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains` (no `preload` until launch) | `next.config.js`, every path |
| `X-Content-Type-Options` | `nosniff` | same |
| `Referrer-Policy` | `strict-origin-when-cross-origin`, every browser's default, so the Google keys' referrer restrictions see what they always saw | same |
| `Permissions-Policy` | `geolocation=(self), camera=(), microphone=(), payment=(self "https://js.stripe.com")` | same |
| `Cross-Origin-Opener-Policy` | `same-origin-allow-popups`, so the Google sign-in popup (and Apple's, 1.2) can answer the page | same |
| CORS | None: `/api` is same-origin only. | |

**The CSP** (`lib/http/csp.ts`, one comment per origin saying what loads it):
- `script-src 'self' 'nonce-…' 'strict-dynamic'`, plus `'unsafe-eval'` under `next dev` only (React's dev call stacks). The host names after `'strict-dynamic'` only matter to browsers too old to know it.
- `style-src 'self' 'unsafe-inline'` plus Google sign-in's stylesheet: a nonce can't cover `style="…"` attributes, which many components render (decided 2026-12-03).
- `img-src 'self' data: blob:` plus the three photo buckets (`togeda-profile-photos`, `togeda-post-photos`, `togeda-club-photos`) and Stripe Link.
- `connect-src 'self'` plus Stripe (`api.stripe.com`, Link, and `fonts.googleapis.com` for the Geist CSS Stripe.js fetches for its card form), Google sign-in, Maps JS and, until 1.4, `nominatim.openstreetmap.org`.
- `frame-src`: Stripe (`js.stripe.com`, `hooks.stripe.com` for 3-D Secure, Link), Google sign-in and `www.google.com/maps/embed/`.
- `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`.

**How the nonce travels:** the middleware makes 128 random bits per request and puts the CSP on the request headers, where Next.js finds the nonce and stamps it on every script it renders, and on the response. Stripe, Google sign-in and Maps are added by our own code with `createElement`, which `'strict-dynamic'` trusts, so their loaders take no nonce. The app has no inline script or `<Script>`. The first one sets an `x-nonce` request header in the middleware and reads it with `headers()`.

**Added by the ticket that needs it,** not before: Apple sign-in (`appleid.cdn-apple.com`, 1.2), browser uploads to S3 (`connect-src`, 1.3, if the browser PUTs directly), the full Google map (`*.gstatic.com`, `worker-src blob:`, 1.4/2.7), the realtime socket (`wss://api.togeda.net`, 7.1). 1.4 also drops `nominatim`.

**Rendering:** a nonce needs a per-request render. Every page already is one, because the root layout reads the session cookie, so 0.4 cost nothing here. Static or cached HTML would need the nonce dropped for that page.

**Not covered:** `/.well-known/apple-app-site-association` is proxied from the backend, and Next.js passes the backend's headers through there. It is a JSON file for Apple's servers, not a page.

## 8. Design system and app shell

**Tokens.** The palette stays dark-only and Geist, but components use semantic names defined once in `@theme`, never raw `stone-*`:

| Token | Value | iOS counterpart |
|---|---|---|
| `canvas` | stone-950 | `testColor` (page) |
| `surface` | stone-900 | sheets, sidebar |
| `elevated` | stone-800 | inputs, menus |
| `fill` / `fill-hover` | white/8, white/12 | `main-secondary-color` (rows, tags, square buttons) |
| `glass` | white/5 + `backdrop-blur` | `.bar` / `.ultraThinMaterial` |
| `hairline` | white/10 | low-opacity strokes |
| `fg`, `fg-body`, `fg-muted`, `fg-faint` | white, stone-200, stone-400, stone-500 | primary, body, `.secondary`, tertiary |

Tints stay Tailwind's: emerald for success, amber for pending or warning, red for destructive, blue for info.

**Phone (< 768 px), the iOS shell:**
- **Bottom tab bar:** Home, Map, Create (+), Messages (unread badge), Profile (avatar).
  - Icons only, with `aria-label`s.
  - 49 px plus `env(safe-area-inset-bottom)`, a glass bar with a hairline top.
  - Tapping the active tab scrolls to the top; on Home it also closes search.
- **Top bar per page:**
  - Home: city button, filters, search, and a bell with a badge (iOS `CustomNavBar`).
  - Pushed pages: back (history back, or the parent route when opened from a link), title, actions.
- **Where the tab bar hides:** in a chat room and on `(focus)` routes.
- **Sheets:** bottom sheets with a drag handle.
- **Touch:** targets at least 44 px, inputs at 16 px (no iOS zoom), `100dvh`, `viewport-fit=cover`, `theme-color` = canvas.

**Tablet (768–1023 px):** a 72 px icon rail with the same destinations plus Search and Notifications. Content is centered.

**Desktop (≥ 1024 px):**
- **Sidebar (244 px):** logo; Home, Search, Map, Messages, Notifications, Create, Profile; Settings at the bottom.
- **Content:**
  - Feeds are a 2–3 column card grid.
  - Reading pages (forms, settings) are `max-w-2xl`.
  - Event and club pages are two columns.
  - Messages are two panes (a 360 px inbox beside the room).
  - The map is full-bleed with a side list of visible events instead of the bottom carousel.
- **Right rail (≥ 1280 px)** on Home: friends' activity and your upcoming events.
- **Desktop affordances:** hover states, visible focus, Escape closes, `/` focuses search.

**Get the app:** a dismissible banner on phones only, hidden for 30 days after it's closed. The user agent is read only to pick the store link, never to choose a layout.

**PWA:** `manifest.ts` (name, icons, `display: standalone`, theme colour) and Apple touch icons, so "Add to Home Screen" opens full screen. No service worker until web push.

## 9. Realtime (Stage 7)

- `features/realtime` is a single `RealtimeProvider` mounted in `(main)/layout.tsx` for signed-in users.
- It gets a token from `GET /api/realtime/token`, which is rate-limited and answers `private, no-store`. The token is held in a closure, never stored, and fetched again on every connect.
- It connects with `@stomp/stompjs` to `wss://api.togeda.net/ws`, sending `Authorization: Bearer` in the CONNECT frame, and uses 10 s heart-beats.
- It subscribes to the same 11 `/user/{id}/queue/*` destinations as iOS and turns each event into a TanStack Query cache update: messages, likes, edits, unsends, polls, pins, share requests, room removals and notifications.
- It sends chat messages on `/app/chat` with a client UUID. The message counts as sent only when the echo arrives; with no echo in 15 s it is marked failed, as on iOS.
- **Reconnect:** exponential backoff, and on `visibilitychange` and `online`. After a reconnect it catches up with the after-timestamp endpoints (rooms, notifications, open-chat messages), merging under iOS's thresholds (50/50/150) and reloading above them.
- **Pre-flight (backend ticket):** confirm the socket accepts a browser `Origin` of `https://app.togeda.net` (and localhost in dev) and CONNECT-frame auth.

## 10. Shared building blocks (build once, configure per use)

These are the "bigger classes": generic pieces each feature configures instead of copying. Each is built the first time a ticket needs it, in the folder shown.

| Building block | Where | Configured by | Used by |
|---|---|---|---|
| `defineRoute` | `lib/http` | rate limit, auth, schemas, error policy | every route handler |
| query key factory + `usePagedList` | `lib/query`, `hooks` | key, `fetchPage`, page size | every list |
| `InfiniteList` | `components/lists` | items, row renderer, skeleton, empty state | feeds, search, people lists, notifications, inbox, chat history (reversed), saved, profile and club lists |
| `PeopleList` + `PersonRow` | `components/lists` | tabs (All/Mutual/No-tier), search, row actions or menu | participants, join requests, waitlist, members, club requests, friends, friend requests, bans, chat participants, message likes, poll voters, rate participants, new-group picker |
| `EventCard` / `ClubCard` (full and compact) | `features/feed/components` | variant | feed, search, profile tabs, club events, saved, map preview, chat post previews |
| entity pieces (`ImageGallery`, `HostRow`, `InfoRow`, `ParticipantScroller`, `LocationMap`, `ExpandableText`) | `components/entity` | data | event, club and user pages |
| paging `Sheet` shell (progress bar, `CTABar`, `PageHeader`, `NoticeList`) | `components/ui` | pages | event join, club join, membership, location-off, rating flow |
| `StripeCheckout` | `features/payments` | intent source | ticket cart, flat-price events, club tiers, card update |
| `PhotoPicker` + `ImageCropper` + `useUpload` | `features/media` | slots (6), aspect, bucket | onboarding, edit profile, create/edit event and club, group photo, chat images (7), report evidence (10) |
| `PlaceSearch` / `LocationPicker` | `features/places` | cities or places, bias | feed city, onboarding city, edit profile, map search, create/edit venue |
| `CategoryPicker` | `features/profile/components` | min and max | onboarding (5–20), edit profile (≥5), event and club (≥1), feed filters |
| `ShareSheet` | `features/sharing` | entity | event, club, profile, after create, welcome sheet |
| `ReportSheet` | `features/reports` | reason tree per type | event, club, user, message |
| `RichText` + `LinkGuard` | `features/links` | off-platform list | descriptions, about, chat messages |
| `RemovedNotice` + `BannedList` | `features/moderation` | scope (event or club) | event and club pages and lists |
| `ConfirmDialog`, `Menu`, `Toast`, `Banner`, `EmptyState`, `Skeleton` | `components/ui` | props | everywhere |
| formatters (`formatMoney`, `eventPriceLabel`, relative dates, `formatBigNumbers`) | `lib/format` | none | everywhere |

## 11. Testing

| Kind | What | When |
|---|---|---|
| Logic (Vitest) | Every pure module ported from iOS, with the iOS test cases (same inputs, same outputs), next to the file as `*.test.ts`. Rules with no iOS test get cases from the spec. | every ticket |
| Routes (Vitest) | `defineRoute` itself (rate limit, auth, validation, error mapping) with a mocked API. | Stage 0.3 |
| Browser QA | Chrome at 390 × 844, 768 × 1024 and 1280 × 800, plus a keyboard-only pass and a console and network check (`/port-from-ios` step 10). | every ticket |
| End-to-end | Playwright smoke suite (decided in Stage 8). | before launch |

`npm run check` (spec sync, lint, `tsc`, Vitest) and `npm run build` must both pass before every PR.

## 12. Branches and delivery

- `feature/web-app` is the integration branch, and it stays unreleased until launch.
- Each ticket gets a branch `web/<stage>.<n>-<slug>` off it:
  1. a spec in `ios-port/<slug>/`
  2. the user's go
  3. the build
  4. check, build and QA
  5. a PR into `feature/web-app`
- Merge `develop` into `feature/web-app` whenever `develop` changes (live preview fixes) and fix conflicts there, never on `develop`.
- Launch: a PR from `feature/web-app` into `develop`, then `master`.

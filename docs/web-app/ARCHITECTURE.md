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
| URLs | **Path segments**, and **`/in-app/*` keeps working** | Pages live at `/event/[eventId]`, `/club/[clubId]`, `/user/[userId]` and so on. Share links stay `https://app.togeda.net/in-app/<kind>?id=`: the iOS app opens them if installed (the AASA claims `/in-app/*`), otherwise the web renders the page at that URL (a `rewrites()` entry in `next.config.js` to the path route, ticket 0.8). Legacy `/event?id=` and `/club?id=` redirect permanently. |
| Client data | **TanStack Query** | One cache for lists, paging, optimistic updates, polling and refetch on focus. Server pages prefetch and hydrate it. |
| Realtime | **Direct STOMP socket with a short-lived token** | The chat page asks `/api/realtime/token` for the access token, keeps it in memory only, and connects to `wss://api.togeda.net/ws` with it in the STOMP CONNECT frame, as iOS does. This is the one written exception to "only the server calls the backend". |
| Signed out | **Event and club pages only** | They stay public, read through the service account. Everything else needs an account. A signed-out visitor at `/` sees a welcome page, and shared user links ask them to sign in. |
| Sign-in methods | Email, Google, **and Apple** | Apple needs a Services ID and a backend change (`backend-tickets/`). |
| Rollout | **Launch at full parity** | Everything builds on `feature/web-app`, with `develop` merged in regularly, and goes live once at the end. |
| Desktop navigation | **Left sidebar** | Labeled sidebar ≥1024 px, icon rail 768–1023 px, iOS bottom tab bar below 768 px. Right rail on wide screens. |
| Native app promotion | **Gentle banner only** | A dismissible "Get the app" banner on phones, hidden for 30 days after it's closed. `StoreModal` stays only for what the web can't do. |
| Maps | **Google Maps JS for maps; our own routes for lookups** | The map tab and the location picker render with Google Maps JS in the browser, clustering with `@googlemaps/markerclusterer` (2.7, 5.2). City and place search and reverse geocoding go through `/api/places/*` with a server-side key, so no key reaches the browser and the billed requests sit behind our rate limits. Those limits only raise the cost of abuse — they count per IP for a signed-out visitor, from a header a client can forge, in a per-instance store — so the hard ceiling on the bill is still a daily quota cap in Google Cloud (decided 2026-12-07, ticket 1.4). |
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
│  ├─ not-found.tsx · error.tsx      404 and "We hit a snag" outside the groups (a group layout that fails)
│  ├─ (main)/                        App shell: bottom tabs < md · icon rail md · sidebar ≥ lg
│  │  ├─ layout.tsx                  <AppShell>
│  │  ├─ error.tsx · not-found.tsx   "We hit a snag" and 404 inside the shell
│  │  ├─ [...missing]/               every unmatched address: its 404 renders inside the shell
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
│  │                                 No in-app/ folder: next.config.js rewrites the universal links
│  │                                 (/in-app/event?id=, /in-app/club?id=, the two tier links) to the
│  │                                 path routes, so they render in place, with a canonical link to the
│  │                                 path URL. 1.9 adds /in-app/user; each later shareable page adds its own.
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
│  ├─ layout/                        AppShell, BottomTabBar, SideNav (rail → sidebar), TopBar, HomeTopBar,
│  │                                 PageContainer, BackButton, GetTheAppBanner, SignedOutBar, ShellCounts
│  ├─ app-store/                     the native app from the web: StoreModal, StoreButtons, AppOnlyState, AppRedirect
│  ├─ lists/                         InfiniteList, PersonRow, PeopleList, ListSkeleton, SearchField
│  ├─ entity/                        what event, club and user pages share: ImageGallery, HostRow,
│  │                                 InfoRow, ParticipantScroller, LocationMap, ExpandableText, InterestChips
│  └─ states/                        full-page states: NotFound, ServerError (+ RouteError, the error.tsx body),
│                                    Offline (+ OfflineGate, the cover); ErrorState with the first list that needs it
│
├─ lib/                              INFRASTRUCTURE (no React except query/ and session/)
│  ├─ api/                           backend client (server-only): client, services/<tag>.ts, types.ts
│  ├─ app-api/                       the route contract: core call(), <domain>.ts clients (eventsApi, clubsApi,
│  │                                 participationApi, authApi, uploadsApi), types/<domain>.ts,
│  │                                 schemas/<domain>.ts (zod the routes validate with), errors.ts
│  ├─ session/                       the client session: SessionProvider/useSession (who, never a token)
│  ├─ auth/                          server-only: cookies, session (getSession), refresh, verify-jwt, cognito
│  ├─ http/                          server-only: csrf, rate-limit (+ store), route-helpers (validate, routeError), defineRoute
│  ├─ query/                         client (defaults, per-session tab client, readFresh), QueryProvider, keys,
│  │                                 <domain>.ts read options, server.tsx (request client, prefetch, Prefetched),
│  │                                 paged-list (the paging rules usePagedList runs)
│  ├─ format/                        money, dates, numbers (K/M/B), text
│  ├─ links/                         urls (share links, page paths, canonical), app-link (opening the app),
│  │                                 metadata (link previews), calendar links, safe returnTo
│  ├─ config/                        /app/config (off-platform list, device blocking), cached
│  ├─ storage/                       safe localStorage with zod read-back
│  └─ validation/                    shared zod primitives: id params, trimmed text, coordinates
├─ hooks/                            cross-feature hooks: usePagedList, usePageStack, useNow; later useMediaQuery,
│                                    useDebouncedValue, useIntersection, useOnline, useVisibility, useMounted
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

**Sign-in and refresh go to Cognito directly** (`USER_PASSWORD_AUTH`, `REFRESH_TOKEN_AUTH`, the web's own app client), as before 0.2. Google goes through the backend's `googleSignIn`, whose tokens come from the same app client (checked in 0.2 QA), so one refresh path serves both. iOS uses the backend's `/cognito/login` and `/cognito/refreshToken` instead, which also check for bans there.

**1.1 stayed on Cognito-direct** (decided 2026-12-07, superseding 2026-12-03). Going straight to Cognito already satisfies two of the three things B7 was asked for — the password and the refresh token travel in a JSON body, never in a URL, and Cognito's `__type` is a real error code rather than a sentence — so what the web gives up is the backend's ban check at sign-in: a banned account signs in and is refused by its first backend call, which is where ticket 1.6 picks it up. The one consequence inside the auth routes is that a *disabled* Cognito account can only be told from a wrong password by matching the message text, because Cognito answers `NotAuthorizedException` for both (`features/auth/logic/cognito-errors.ts`, commented, delete when B7 lands). The web moves onto `/cognito/login` when B7 reaches prod.

**`middleware.ts`, on every matched request** (Node runtime: SECRET_HASH needs `node:crypto`):
0. **Legacy addresses:** `/event?id=<id>` and `/club?id=<id>` get a 308 to the path page, with the rest of the query but not `id` (`legacyRedirect`, `lib/links/urls.ts`).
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
- shapes the DTO for the view, dropping what the viewer may not see (for example, an exact location for someone who hasn't joined).

A page that hands data to client components prefetches it into this request's `QueryClient` and wraps them in `<Prefetched>` (`lib/query/server.tsx`). It uses the browser's query options with a server `queryFn`, so the key and the data's shape match: the event and club pages do it for a signed-in visitor's status (`getEventStatus`, `getClubStatus`, shared with their `/status` routes). A prefetch never throws; what fails there the browser reads again.

Independent loads go through `Promise.all`. A loader used by both `generateMetadata` and the page is wrapped in `cache()`.

**Keys and read options** live in `lib/query/`: the key factory in `keys.ts`, and one `queryOptions()` per read in `<domain>.ts`, so a shared component (`LocationMap`) and a feature read the same cache entry. Keys start with the domain and the id, so `eventKeys.event(id)` reaches everything about one event:

```ts
export const eventKeys = {
  all: ["events"] as const,
  event: (eventId: string) => [...eventKeys.all, eventId] as const,
  status: (eventId: string) => [...eventKeys.event(eventId), "status"] as const,
};
```

**Client hooks** live in `features/<x>/hooks/`. A join sheet keeps its flow state (its pages, its copy of the viewer, busy flags) in its own hooks: it decides once when it opens, and a background refresh never moves its page. Its reads go through the cache with `readFresh()` (fresh, one try), so the page behind follows.

| Behaviour | How |
|---|---|
| Defaults | `staleTime` 30 s, refetch when the tab is shown again (iOS refreshes on foreground). Reads retry once on a network error or a 5xx and never on a 4xx; writes never retry; a server prefetch never retries. Reads that belong to an open flow (`FLOW_READ`) refresh only when the flow asks. |
| Sessions | One client per tab (every `useQuery` keeps the client it started with, so it is never swapped). `QueryProvider` empties it while rendering the moment the session changes (sign-in, sign-out, a 401), before any component reads or fetches; per-user data shows only while signed in. After that render it reads again what is still shown and enabled (signed in again: the About-you step), ticket 0.7. |
| Paging | `usePagedList` (`hooks/`), the port of iOS `PagedListViewModel`, on `useInfiniteQuery`: dedupe by id, a refresh swaps in page 0 alone once it arrives (`refreshPagedList`: cancel what's loading, then `infiniteQuery({ pages: 1 })`), a failed page makes Load more a manual retry, no automatic retry. Page size 15 unless iOS says otherwise. A list opened again with rows older than 30 s refreshes; coming back to the tab doesn't (iOS keeps every page until a pull, so nobody loses their place). After a change, call `refreshPagedList`, not `invalidateQueries` (which would refetch every loaded page). |
| Mutations | Writes are direct `*Api` calls in the flow; afterwards the flow writes the fresh read into the cache (`setQueryData`) or invalidates the keys it touched, then `router.refresh()`. `useMutation`, optimistic where iOS is (like, save, pin, vote, archive) and rolled back with iOS's message, arrives with 2.1. |
| Polling | Only where realtime doesn't reach: unread counts before Stage 7, and payment webhook waits (bounded, as iOS: event 2 × 1 s, club 4 tries), each try a `readFresh`. |
| Races | `readFresh()` lets a read of the same key already on its way land, then asks again, so an answer that started before a change never stands for after it. The ticket quote's requests are cancelled when a new checkout begins, and every sheet starts without an earlier sheet's quotes. Search will debounce and abort the previous request through the query signal. |

`lib/app-api` is the typed `fetch` to our routes, one client per domain (`eventsApi`, `clubsApi`, …). It returns `{ ok, status, data }`, never throws on HTTP errors, and takes no token argument: the session cookie rides along. Query functions turn `!ok` into a thrown `AppApiError` with `unwrap()`, so TanStack Query sees the failure; `banMessage`, `isAccountBlocked` and `failureMessage` read an `AppApiError` like a failed answer.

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
- `connect-src 'self'` plus Stripe (`api.stripe.com`, Link, and `fonts.googleapis.com` for the Geist CSS Stripe.js fetches for its card form) and Google sign-in. Maps JS and `nominatim.openstreetmap.org` were there until 1.4 removed both.
- `frame-src`: Stripe (`js.stripe.com`, `hooks.stripe.com` for 3-D Secure, Link), Google sign-in and `www.google.com/maps/embed/`.
- `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`.

**How the nonce travels:** the middleware makes 128 random bits per request and puts the CSP on the request headers, where Next.js finds the nonce and stamps it on every script it renders, and on the response. Stripe and Google sign-in — and the Google map from 2.7 — are added by our own code with `createElement`, which `'strict-dynamic'` trusts, so their loaders take no nonce. The app has no inline script or `<Script>`. The first one sets an `x-nonce` request header in the middleware and reads it with `headers()`.

**Added by the ticket that needs it,** not before: Apple sign-in (`appleid.cdn-apple.com`, 1.2), browser uploads to S3 (`connect-src`, 1.3, if the browser PUTs directly), the full Google map (`*.gstatic.com`, `worker-src blob:`, 2.7), the realtime socket (`wss://api.togeda.net`, 7.1). 1.4 instead **removes** `nominatim` and `maps.googleapis.com`: its lookups run on the server, so the browser calls no third party.

**Rendering:** a nonce needs a per-request render. Every page already is one, because the root layout reads the session cookie, so 0.4 cost nothing here. Static or cached HTML would need the nonce dropped for that page.

**Not covered:** `/.well-known/apple-app-site-association` is proxied from the backend, and Next.js passes the backend's headers through there. It is a JSON file for Apple's servers, not a page.

## 8. Design system and app shell

**Tokens.** The palette stays dark-only and Geist, but components use role names defined once in `src/styles/globals.css` (`@theme inline`, ticket 0.6), never raw `stone-*`, `white` or `black`. Each compiles to exactly the CSS of the class it replaced, so moving onto them changed no pixel. `src/test/design-system.test.ts` enforces them.

| Token | Value | Role | iOS counterpart |
|---|---|---|---|
| `canvas` | stone-950 | page background; bottom bars (`/90`, `/95`) and the photo veil (`/80`) | `testColor` (page) |
| `surface` | stone-900 | sheets, dropdowns, toasts | sheets, sidebar |
| `elevated` | stone-800 | things on a surface: suggestions, the busy card, the no-photo box | menus |
| `raised` | stone-700 | the "+N" avatar bubble | |
| `glass` | white/5 | glass cards (with `backdrop-blur-sm` over a photo); hover wash on quiet buttons | `.bar` / `.ultraThinMaterial` |
| `fill` / `fill-hover` | white/8, white/12 | rows, chips, inputs | `main-secondary-color` (rows, tags, square buttons) |
| `fill-strong` / `fill-strong-hover` | white/10, white/20 | round icon buttons, skeletons, image placeholders, neutral icon discs | nav buttons |
| `hairline` | white/10 | borders and dividers | low-opacity strokes |
| `hairline-strong` | white/15 | secondary button and chip borders | |
| `focus` | white/60 | the keyboard focus ring | |
| `scrim` | black, always with an alpha | dim layers: `/70` behind dialogs, `/90` photo viewer | |
| `fg`, `fg-bright`, `fg-body`, `fg-soft` | white, stone-100, stone-200, stone-300 | primary text; toast text; body; chips and dialog text | primary, body |
| `fg-muted`, `fg-faint`, `fg-ghost` | stone-400, stone-500, stone-600 | `.secondary`; tertiary (large or non-essential text only); decorative only | `.secondary`, tertiary |
| `primary`, `primary-hover`, `on-primary` | white, stone-100, stone-900 | the primary button and selected fills, and what sits on them | `blackAndWhite` fill with `testColor` text |

- **A one-off alpha** uses `fg/<n>` or `scrim/<n>` (`border-fg/20`). A role that repeats gets a name here instead.
- **Tints stay Tailwind's:** emerald for success, amber for pending or warning, red for destructive, blue for info.
- **Icons** are `Icon` (Heroicons outline by name) and `BrandIcon` (Google, Apple, Google Play); the same test refuses an inline `<svg>` anywhere else.

**Phone (< 768 px), the iOS shell:**
- **Bottom tab bar:** Home, Map, Create (+), Chats (iOS's name for the inbox at `/messages`; unread badge), Profile (avatar).
  - Icons only, with `aria-label`s.
  - 49 px plus `env(safe-area-inset-bottom)`, a glass bar with a hairline top.
  - Tapping the active tab scrolls to the top; on Home it also closes search.
- **Top bar per page:**
  - Home: city button, filters, search, and a bell with a badge (iOS `CustomNavBar`).
  - Pushed pages: back (history back, or the parent route when opened from a link), title, actions.
- **Where the tab bar hides:** in a chat room and on `(focus)` routes.
- **Sheets:** bottom sheets with a drag handle.
- **Touch:** targets at least 44 px, inputs at 16 px (no iOS zoom), `100dvh`, `viewport-fit=cover`, `theme-color` = canvas.

**Tablet (768–1023 px):** a 72 px icon rail with the same destinations plus Search and Notifications. Content is centered. The rail and the sidebar are one `SideNav` that widens at 1024 px.

**Desktop (≥ 1024 px):**
- **Sidebar (244 px):** logo; Home, Search, Map, Messages, Notifications, Create, Profile; Settings at the bottom.
- **Content:**
  - Feeds are a 2–3 column card grid.
  - Reading pages (forms, settings) are `max-w-2xl`.
  - Event and club pages are two columns.
  - Messages are two panes (a 360 px inbox beside the room).
  - The map is full-bleed with a side list of visible events instead of the bottom carousel.
- **Right rail (≥ 1280 px)** on Home: friends' activity and your upcoming events. A page-level column, built by 2.1.
- **Desktop affordances:** hover states, visible focus, Escape closes, `/` focuses search.

**Get the app:** a dismissible banner on phones only, hidden for 30 days after it's closed (a cookie the `(main)` layout reads, so the first paint is right), and never in the installed web app. The user agent is read only to pick the store link, never to choose a layout.

**Signed out** (decided 2026-12-04): no navigation. `/` is the welcome page (iOS `IntroView`); other pages get a slim bar with the logo and Log in (Get the app from 768 px). Log out lives on the Settings page, as on iOS.

**PWA:** `manifest.ts` (name, icons, `display: standalone`, theme colour), `icon.png`, `apple-icon.png` and `favicon.ico` from the iOS app icon, `viewport-fit=cover` and a black status bar, so "Add to Home Screen" opens full screen. No service worker until web push.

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
| `usePageStack` | `hooks` | the page and step types | the event and club join sheets |
| `InfiniteList` (2.1) | `components/lists` | rows, row renderer, the `pagedListState` of the list, skeleton, empty state | feeds, search, people lists, notifications, inbox, chat history (reversed), saved, profile and club lists |
| `PeopleList` + `PersonRow` | `components/lists` | tabs (All/Mutual/No-tier), search, row actions or menu | participants, join requests, waitlist, members, club requests, friends, friend requests, bans, chat participants, message likes, poll voters, rate participants, new-group picker |
| `EventCard` / `ClubCard` (compact, 1.7) and `FeedEventCard` / `FeedClubCard` on the `FeedCardShell` (full, 2.1) | `features/feed/components` | the card's data, an optional node above it, the menu's own rows | feed, search, profile tabs, club events, saved, map preview, chat post previews |
| entity pieces (`ImageGallery`, `HostRow`, `InfoRow`, `ParticipantScroller`, `LocationMap`, `ExpandableText`) | `components/entity` | data | event, club and user pages |
| paging `Sheet` shell (progress bar, `CTABar`, `PageHeader`, `NoticeList`) | `components/ui` | pages | event join, club join, membership, location-off, rating flow |
| `StripeCheckout` | `features/payments` | intent source | ticket cart, flat-price events, club tiers, card update |
| `PhotoPicker` + `ImageCropper` + `useUpload` | `features/media` | slots (6), aspect, bucket | onboarding, edit profile, create/edit event and club, group photo, chat images (7), report evidence (10) |
| `PlaceSearch` / `LocationPicker` | `features/places` | cities or places, bias | feed city, onboarding city, edit profile, map search, create/edit venue |
| `CategoryPicker` | `features/profile/components` | min and max | onboarding (5–20), edit profile (≥5), event and club (≥1), feed filters |
| `ShareSheet` | `features/sharing` | entity | event, club, profile, after create, welcome sheet |
| `ShareButton` | `features/sharing` | entity kind and id | the event and club pages' top bars; 3.1 folds it into the ⋯ menu |
| `CalendarRows` (Google Calendar + `.ics`) | `features/sharing` | a calendar event | the event page's date row, the welcome sheet after a join |
| `ReportSheet` | `features/reports` | reason tree per type | event, club, user, message |
| `RichText` + `LinkGuard` | `features/links` | off-platform list | descriptions, about, chat messages |
| `RemovedNotice` + `BannedList` | `features/moderation` | scope (event or club) | event and club pages and lists |
| `ConfirmDialog`, `Menu`, `Toast`, `Banner`, `EmptyState`, `Skeleton`, `ActionRow` | `components/ui` | props | everywhere |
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
- **At the end of each stage**, every ticket branch of that stage is merged into `feature/web-app`, and the result is checked, built and smoke-tested. Then the ticket branches are deleted, so each stage starts from one base.
- Merge `develop` into `feature/web-app` whenever `develop` changes (live preview fixes) and fix conflicts there, never on `develop`.
- Launch: a PR from `feature/web-app` into `develop`, then `master`.

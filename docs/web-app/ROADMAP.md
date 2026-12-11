# Togeda web app: roadmap

Every iOS feature, mapped to stages and tickets for the web.
- Mapped from iOS `86c803e` on 2026-12-03.
- Architecture and decisions: [`ARCHITECTURE.md`](ARCHITECTURE.md).

## How to use this file

Build each ticket with `/port-from-ios <slug>` on a branch `web/<n.m>-<slug>` off `feature/web-app`. The skill:
1. reads the iOS files named here,
2. writes `ios-port/<slug>/SPEC.md`,
3. waits for a go,
4. builds, tests and runs Chrome QA,
5. opens a PR into `feature/web-app`.

The **Items** of a ticket are its behaviour checklist; the Swift source still wins on details. Tick the Status column when a ticket's PR is merged.

**Order:**
- Stages run in order. Inside a stage, follow **Needs**.
- Stage 0 changes no behaviour. It is the foundation every later ticket builds on.
- Launch happens once, after Stage 8 (full parity).

**Sizes:** S = one screen or one rule set · M = a few screens or new routes · L = a flow across several screens.

**What's already on the web** (develop, 2026-12-03):
- public event and club pages
- the email and Google `AuthModal`
- the event join sheet with tickets, promo codes and holds
- club join and the tier manager with Stripe
- the UI primitives (now in `src/components/ui/`)
- 17 Vitest files (154 tests)

Tickets marked *delta* start from that code and port what iOS does differently.

## Stages

| # | Ticket | Size | Needs | Status | What |
|---|---|---|---|---|---|
| **0** | **Foundation** | | | | |
| 0.1 | `restructure` | L | — | ✓ | Move the code into `features/`, `components/` and `lib/`, and split the 700–1,500-line components. No behaviour change. |
| 0.2 | `session-cookies` | L | 0.1 | ✓ | httpOnly cookie session, middleware refresh and route protection, CSRF check, auth fixes |
| 0.3 | `route-kit` | M | 0.2 | ✓ | `defineRoute`, rate limits on every write, `server-only` everywhere it belongs |
| 0.4 | `security-headers` | S | 0.2 | ✓ | Nonce CSP, HSTS, nosniff, Referrer-Policy, Permissions-Policy, COOP; CORS removed |
| 0.5 | `query-layer` | M | 0.2 | ✓ | TanStack Query, the key factory, server prefetch and hydration, `usePagedList` |
| 0.6 | `design-tokens` | M | 0.1 | ✓ | Semantic dark tokens, the missing primitives, existing pages moved onto tokens |
| 0.7 | `app-shell` | L | 0.5, 0.6 | ✓ | Tab bar, rail and sidebar; top bars; route-group layouts; welcome page; Get-the-app banner; PWA manifest |
| 0.8 | `routes-and-links` | M | 0.7 | ✓ | `/event/[id]` and `/club/[id]`, legacy redirects, `/in-app` rendered in place, metadata, sitemap |
| 0.9 | `app-config` | S | 0.3 | ✓ | `/app/config` loader: off-platform link list and the device-blocking flag |
| **1** | **Accounts and profiles** | | | | |
| 1.1 | `auth-pages` | L | 0.8 | | Login, register, verify, forgot password, Google; a sign-in gate that resumes the action |
| 1.2 | `apple-sign-in` | M | 1.1, B1 | | Sign in with Apple on the web |
| 1.3 | `media` | M | 0.3 | | Photo picker, cropper, resize and re-encode, presigned upload, image viewer |
| 1.4 | `places` | M | 0.4 | ✓ | City and place search and reverse geocoding, through our own `/api/places/*` routes |
| 1.5 | `onboarding` | L | 1.1, 1.3, 1.4, B4 | ✓ | Profile completion steps → `addBasicInfo` |
| 1.6 | `account-block` | M | 1.1, 0.9 | | Blocked cover, case status, appeal |
| 1.7 | `my-profile` | M | 1.5 | | The Profile tab |
| 1.8 | `edit-profile` | M | 1.7 | | Edit profile, birthday once, socials, email updates |
| 1.9 | `user-profile` | M | 1.7 | | `/user/[id]` with friendship actions, privacy states, block and report entry |
| 1.10 | `settings` | M | 1.7 | | Settings menu, password, privacy, blocked users, saved, delete account |
| **2** | **Discovery** | | | | |
| 2.1 | `feed` | L | 0.8, 1.4 | | Events, Clubs and Friends feeds, cards, paging, save |
| 2.2 | `feed-location` | M | 2.1 | | City button, location sheet, the location-optional rules |
| 2.3 | `feed-filters` | M | 2.1 | | Filter sheet, sort mapping, remembered filters |
| 2.4 | `sharing` | M | 2.1 | | Share sheet: copy the `/in-app` link, Web Share. Sharing into chats comes in 7.7. |
| 2.5 | `reports` | M | 1.3 | | Report sheets for events, clubs and users, with evidence; hide event |
| 2.6 | `search` | M | 2.1 | | Search across events, people and clubs, with recents |
| 2.7 | `map` | L | 1.4, 2.1 | | Map tab with clustering, tile cache, previews |
| **3** | **Events** | | | | |
| 3.1 | `event-page` | L | 2.1 | | Signed-in parity of the event page |
| 3.2 | `event-join-delta` | M | 3.1 | | *delta*: the join sheet and welcome sheet against iOS head |
| 3.3 | `event-people` | L | 3.1 | | Participants, join requests, waitlist, host tools, participants' tickets |
| 3.4 | `moderation` | M | 3.3 | | Remove and ban, banned lists, removed notices (event and club scopes) |
| 3.5 | `event-host-actions` | M | 3.1 | | Start and stop, delete, chat permissions after the end, recreate entry |
| 3.6 | `reviews` | M | 3.3 | | Rating flow after an event; a user's reviews |
| **4** | **Clubs** | | | | |
| 4.1 | `club-page` | L | 3.1 | | Signed-in parity of the club page |
| 4.2 | `club-people` | M | 4.1, 3.4 | | Members, join requests, admins, member tiers, remove and ban |
| 4.3 | `club-membership-delta` | M | 4.1 | | *delta*: club join and the tier manager against iOS head; My Memberships |
| 4.4 | `club-events` | S | 4.1 | | All of a club's events |
| **5** | **Create and edit** | | | | |
| 5.1 | `wallet` | M | 1.7, B5 | | Stripe Connect status and onboarding |
| 5.2 | `location-picker` | M | 1.4 | | Map venue picker with a centre pin and search |
| 5.3 | `description-editor` | M | 0.9 | | Description field with link labels and the off-platform note |
| 5.4 | `create-event` | L | 1.3, 5.2, 5.3 | | Create an event (everything except ticket types) |
| 5.5 | `tickets-host` | L | 5.1, 5.4 | | Ticket types and promo codes in create and edit; the Stripe wall |
| 5.6 | `create-club` | L | 5.1, 5.4 | | Create a club, with the tier editor |
| 5.7 | `edit-event` | M | 5.4, 5.5 | | Edit event |
| 5.8 | `edit-club` | M | 5.6 | | Edit club and its membership tiers |
| 5.9 | `create-drafts` | S | 5.4, 5.6 | | Save as Draft, one per type |
| **6** | **Friends and notifications** | | | | |
| 6.1 | `friends` | M | 1.9 | | Friends lists, requests, add, accept and remove |
| 6.2 | `notifications` | M | 3.6, 6.1 | | Notification list, typed rows, unread badge (polled until 7.1) |
| **7** | **Chat** | | | | |
| 7.1 | `realtime` | L | B2 | | STOMP client, token handoff, events → cache, reconnect and catch-up, live badges |
| 7.2 | `inbox` | M | 7.1 | | Rooms, search, mute, archive, delete, leave, archived |
| 7.3 | `chat-room` | L | 7.2 | | Messages, send, reply, like, edit, unsend, report, retry, drafts, lock banners |
| 7.4 | `chat-images` | M | 7.3, 1.3 | | Images and albums (up to 7), image viewer |
| 7.5 | `chat-pins` | S | 7.3 | | Pin up to 3 messages |
| 7.6 | `chat-polls` | M | 7.3 | | Create, edit, vote, close, voters |
| 7.7 | `chat-share` | M | 7.3, 2.4 | | Share events and clubs into chats; share requests |
| 7.8 | `group-chats` | M | 7.3 | | New message, new group, group settings, participants |
| **8** | **Launch readiness** | | | | |
| 8.1 | `web-push` | L | 7.1, 0.7, B3 | | Service worker, push subscription, permission prompt |
| 8.2 | `observability` | S | — | | Decide and add error monitoring (Sentry was proposed) |
| 8.3 | `rate-limit-store` | S | 0.3 | | Decide and add a shared limiter store (Redis) if there's more than one instance |
| 8.4 | `e2e-smoke` | M | — | | Decide and add a Playwright smoke suite |
| 8.5 | `quality-pass` | M | all | | Accessibility, performance and SEO pass over every page |
| 8.6 | `launch` | S | all | | Merge to develop and master, verify redirects and links, watch |

## Backend tickets (write them in `backend-tickets/`, gitignored)

| # | Ticket | Why |
|---|---|---|
| B1 | Apple sign-in from the web | `appleSignIn` must accept identity tokens issued to a web Services ID, not only the iOS bundle id. Apple-only accounts can't reach the web otherwise. |
| B2 | Browser websocket | Confirm `wss://api.togeda.net/ws` accepts the browser `Origin` `https://app.togeda.net` (plus localhost in dev) and auth in the STOMP CONNECT frame (what iOS sends: `WebSocketManager.swift:206`). |
| B3 | Web push | Store web-push subscriptions per user and device, and send with VAPID next to APNs and FCM. |
| B4 | A WEB platform value | `deviceType` (`UserDto`, `addDeviceTokenForUser`) and `/app/config?platform` accept only `IOS` and `ANDROID`. |
| B5 | Stripe Connect from the web | `getOnboardingLink` takes only `accountId`, so the backend picks the return and refresh URLs. Web onboarding needs them to point back to `app.togeda.net/settings/wallet`. |
| B6 | Device blocking on the web | iOS proves the device with DeviceCheck and Android with Play Integrity. Define what a web client sends, or confirm it's exempt while `deviceBlocking.enabled` is on. |
| B7 | Sign-in endpoints the web can use | So the web can sign in and refresh through the backend as iOS does, with its ban checks: `/cognito/login` and `/cognito/refreshToken` take the password and refresh token in a POST body instead of the query string (URLs land in access logs), and an unconfirmed account answers with an error code instead of only the text "user is not confirmed" (iOS matches the text, `LoginView.swift:157`). Until then the web signs in with Cognito directly (decided 2026-12-03, ticket 0.2). |

## Not on the web

- **Staff admin tools:** app only (user decision, 2026-12-03). This covers appeals, Blocked From App, the admin email composer, trending weight, free boost, change date, roles, and the unsent-message admin reveal. The web hides every ADMINISTRATOR section.
- **Native only, each with a substitute or nothing:**

  | iOS | Web |
  |---|---|
  | EventKit | Google Calendar link plus `.ics` |
  | `maps://` | Google Maps directions link |
  | Instagram Stories overlay | nothing |
  | haptics | nothing |
  | Lottie splash | nothing |
  | Tenjin attribution | nothing |
  | app icon badge | nothing |
  | `versionsSupported` and Review-backend routing | nothing |
  | in-app update gate | nothing |
  | Crashlytics | 8.2 |

- **Dead in iOS, never port:** phone-number verification (every call is commented out), `CompletedEventView` and Memories, `ChatView2`/`MessageInputView2`/`MessageReadView`, the permissions onboarding (mode `.legacy`), `LinkPreview`, `UnsplashPickerSheet`, `NotificationsViewModel`, and the old currencies picker. People You May Know and message requests are in the spec but unused by iOS.
- **Planned on iOS, not built yet:** registration questions and Badges 2.0. Port them as delta tickets once iOS ships them.

---

## Stage 0 · Foundation

### 0.1 · Restructure into feature slices · `restructure`

Move the code into the layout in ARCHITECTURE §3, with **no behaviour change**.
- Move `src/app/components/ui/*` → `src/components/ui/`.
  - `ImageGallery`, `HostRow`, `ParticipantScroller`, `LocationMap` → `src/components/entity/`.
  - `DateFormatter` and `EventDateFormatter` → `lib/format` (the logic) plus a client leaf.
- Move feature code:

  | From | To |
  |---|---|
  | `src/app/components/event-join/*` and `src/lib/event-join/*` | `features/event-join/{components,hooks,logic}` |
  | `membership/*`, `src/app/club/ClubMembershipProvider.tsx` and `lib/club-membership/*` | `features/club-membership` |
  | `payment/*` | `features/payments` |
  | `AuthModal`, `AuthContext`, `GoogleProvider`, `UserBadge` | `features/auth` |
  | `StoreModal`, `AppRedirect` | `features/sharing` |

- Split the oversized components along their existing steps and pages:
  - `AuthModal.tsx` (1,484 lines)
  - `MembershipSheet.tsx` (1,305)
  - `EventJoinSheet.tsx` (783)
  - `event-join/checkout.tsx` (584)
- Split support files:
  - `src/lib/schemas.ts` → `lib/app-api/schemas/<domain>.ts`; the shared id params go to `lib/validation`.
  - `lib/app-api/index.ts` and `types.ts` → per-domain modules.
  - `api-helpers.ts`, `rate-limit.ts` → `lib/http/`.
  - `verify-jwt.ts`, `cognito-utils.ts` → `lib/auth/`, each with `import "server-only"`.
- Add the ESLint import-boundary rules (ARCHITECTURE §3).
- Add a `README.md` per touched slice, kept in step with the code.
- Update `.claude/skills/port-from-ios/references/*` to the new paths, and the "no shared primitives yet" and "no tab bar" lines.
- **Verify:** `npm run check` and `npm run build` pass; Chrome QA of the event page, the join flows (free, request, ticketed), the club page and tiers, login, register and Google, at three widths.
- **Done** on `web/0.1-restructure` (spec: `ios-port/restructure/SPEC.md`).
  - As agreed while building it, only the standalone pieces were cut. AuthModal's screens stay inside until 1.1 rebuilds them, and both join sheets' page switches until 0.5 does. Each would otherwise have needed a 35–40-prop interface.
  - Corrections to ARCHITECTURE found on the way:
    - the client session is in `lib/session`
    - `StoreModal`/`AppRedirect` are in `components/app-store`
    - the route schemas are in `lib/app-api/schemas`
    - a `participationApi` handles join, leave and cancel for events and clubs alike
  - `src/test/architecture.test.ts` and ESLint now enforce the layers.

### 0.2 · Cookie session · `session-cookies`

Tokens move out of JavaScript (ARCHITECTURE §4).
- `/api/auth/login`, `google`, `verify` (auto-login) and `refresh` set `togeda_at`, `togeda_rt` and `togeda_uid`. Nothing returns a token in a body.
- `src/middleware.ts` refreshes near expiry, protects signed-in paths, checks `Origin` on `/api` writes, and validates `returnTo`.
- `lib/auth/session.ts`:
  - `getSession()` with `cache()`
  - JWT checks: issuer, `token_use=access`, `client_id`
  - `serverApi()`
  - `userApi()` reads the cookie session
- `SessionProvider`/`useSession()` replace `AuthContext`/`useAuth()`. The `*Api` calls drop the token argument.
- Remove every localStorage token key: `togeda_token`, `togeda_google_auth_complete`, `togeda_display_name`, `togeda_pending_email`.
- Logout revokes the refresh token and deletes cookies with matching attributes.
- **Fixes these known issues** (port-from-ios `web-rules.md`):
  - the logout cookie path
  - verify's auto-login setting no refresh cookie
  - the dead implicit-flow `/auth/callback` page (deleted)
  - the issuer-only JWT check
- **Verify:** sign in and out with email and Google; refresh across expiry (shorten the token in dev); every existing flow while signed in; a cross-origin POST is rejected.
- **Done** on `web/0.2-session-cookies` (spec: `ios-port/session-cookies/SPEC.md`).
  - **Decided 2026-12-03:**
    - sign-in and refresh stay with Cognito directly until 1.1 and B7;
    - the refresh cookie lives until Cognito refuses it (400 days, the browser cap);
    - people signed in on the old site sign in once more;
    - the verify screen no longer reopens after a reload.
  - **Corrections to ARCHITECTURE found on the way:**
    - `serverApi()` and `userApi()` are in `lib/api/index.ts` (`lib/auth` holding them would be a folder cycle);
    - `/api/auth/refresh` is gone, because the middleware refreshes;
    - the middleware runs on Node;
    - the CSRF check reads the `Host` and `x-forwarded-host` headers;
    - the client session user is `{ id }` until the (main) layout supplies name and photo.
  - **Removed localStorage keys:** besides the four above, `togeda_pending_password`, `togeda_joined_events` and `togeda_return_to`, which nothing wrote any more.

### 0.3 · Route kit · `route-kit`

- `lib/http/defineRoute.ts` (ARCHITECTURE §6), with Vitest tests for rate limit, auth, validation and error mapping.
- Every existing route (31) moves onto it, and every write gets a rate limit.
- Regroup the `/api` URLs by domain as they move (`/api/events/[eventId]/join`, `/api/clubs/[clubId]/subscription`, …). The `*Api` clients follow, and their signatures stay.
- The rate limiter keys on the user id when signed in, and its store sits behind an interface.
- `Cache-Control: private, no-store` on user data.
- `forwardMessage` decided per route (web-rules §4).
- **Done** on `web/0.3-route-kit` (spec: `ios-port/route-kit/SPEC.md`).
  - **Decided 2026-12-03:**
    - the URLs are regrouped now: 34 route files, one handler each, under `/api/auth`, `/api/users/me`, `/api/events/[eventId]`, `/api/clubs/[clubId]` and `/api/uploads`;
    - the session is read (a local JWT check) before the rate limit, so the limit counts per person; sign-in routes always count per IP.
  - **What changed on the way:**
    - `/api/auth/me` and `/api/auth/profile` became `/api/users/me` and `/api/users/me/profile`, because the middleware doesn't refresh the session under `/api/auth/`;
    - the flat-price payment sheet is a POST (it creates a PaymentIntent);
    - join's 409 answers 200, and `call()` lost its success-status argument;
    - the browser's `isAccountBlocked` follows iOS: a 403 with a `caseId` and any code that isn't a ban;
    - a ban's message reaches the Removed page on every route;
    - `userApi(req)`, `rateLimit()`, `parseBody()` and `parseParams()` are gone, all replaced by `defineRoute`.
  - **New checks:** `src/test/architecture.test.ts` requires `defineRoute` on every handler and `import "server-only"` on every server file; `src/test/api-routes.test.ts` checks each client call against the route files.

### 0.4 · Security headers · `security-headers`

- The ARCHITECTURE §7 headers: the nonce CSP from `middleware.ts`, the fixed headers from `next.config.js`.
- The CORS block in `next.config.js` is removed.
- **Verify:** no CSP violations in the console across every existing flow (Stripe payment, Google sign-in, maps embed).
- **Done** on `web/0.4-security-headers` (spec: `ios-port/security-headers/SPEC.md`).
  - **Decided 2026-12-03:**
    - inline styles stay allowed (`'unsafe-inline'` in `style-src`): a nonce can't cover `style="…"` attributes;
    - photos only from the three S3 buckets, by name;
    - no nonce is passed to the Stripe, Google or Maps loaders: `'strict-dynamic'` trusts what our code adds, and the app has no `<Script>`.
  - **Found in QA:** Stripe.js fetches the Geist CSS for its card form from our page, so `fonts.googleapis.com` is in `connect-src`.
  - Only origins in use today are listed. 1.2, 1.3 and 7.1 add theirs; 1.4 took two away (ARCHITECTURE §7).

### 0.5 · Query layer · `query-layer`

- Add `@tanstack/react-query` (approved).
- `lib/query/`:
  - a QueryClient per request on the server and one per tab in the browser
  - key factory
  - `prefetch` and `HydrationBoundary` helper
  - defaults from ARCHITECTURE §5
- `hooks/usePagedList.ts`, the port of iOS `PagedListViewModel`, with `PagedListViewModelTests.swift` ported.
- Move `ClubMembershipProvider` and `useTicketCheckout` state onto queries where it is server state.
- **Take the two join-sheet controllers apart** as their state moves onto queries: `MembershipSheet.tsx` (~1,180 lines) and `EventJoinSheet.tsx` (~760).
  - Pull out page navigation (one shared page-stack hook for both sheets), the seat hold, payment and the tier manager's actions.
  - Move the page switches into their own files.
- **Done** on `web/0.5-query-layer`, cut from `web/0.6-design-tokens` (spec: `ios-port/query-layer/SPEC.md`).
  - **Decided 2026-12-03:** the server prefetch is used now. The event and club pages read a signed-in visitor's status on the server (`getEventStatus`, `getClubStatus`, shared with the `/status` routes), so the Join button is right at first paint.
  - **Built:**
    - `lib/query/`: the client and its defaults, one tab client emptied whenever the session changes, `readFresh()`, keys, read options per domain, `server.tsx` (`requestQueryClient`, `prefetch`, `Prefetched`), `paged-list.ts`;
    - `AppApiError` and `unwrap()` in `lib/app-api/errors.ts`;
    - `hooks/usePagedList.ts` with the 9 iOS cases (plus one web case: a refresh with several pages loaded asks for page 0 alone), run against a real `QueryClient`;
    - `hooks/usePageStack.ts`, used by both sheets;
    - the event sheet as `useEventSheetFlow`, `useSeatHold`, `useEventPayment`, `useEventActions` and `EventSheetPages`; the membership sheet as `useMembershipFlow`, `useMembershipOpening`, `useMembershipFinish`, `useClubJoinActions`, `useManagerActions` and `MembershipPages`.
  - **What moved onto the cache:** the viewer's event and club status (shared with `LocationMap`: one request instead of two), the club membership, tickets, flat and tier fees, and the ticket quote. Each sheet still keeps its own copy of what it decides with.
  - **Small differences:** a read the page itself makes retries once on a network error or a 5xx; the event page refreshes when its tab becomes visible, not on window focus alone; a members-only event whose club tiers failed to load offers Try again instead of an empty list; after a join that makes the viewer a participant, the exact map appears without waiting for the page to refresh.
  - **`fetchQuery`, `prefetchQuery` and `fetchInfiniteQuery` are deprecated** in TanStack Query 5.108: use `queryClient.query()` and `queryClient.infiniteQuery({ pages })`.

### 0.6 · Design tokens and primitives · `design-tokens`

- `@theme` tokens (ARCHITECTURE §8) in `globals.css`.
- Existing pages and components replace raw `stone-*`/`white/*` with tokens. The rendering must look identical: compare screenshots.
- New primitives: `Avatar` (28/32/40/50/60/80), `Field`/`TextArea`, `Menu`, `Tabs`/segmented control, `Switch`, `Card`/`Section`, `Tag`.
- Skeleton shapes for rows, cards and the hero.
- `components/states/*` (not found, error with retry, offline, server error).
- Spinner and icons consolidated (no inline SVG paths left), including the auth modal's `icons.tsx`.
- Merge the duplicates found in 0.1:
  - `NoticeList` (event-join) and `NoticeBlock` (membership)
  - event-join parts' `Card`/`Divider`/`MessageState`
  - `SuccessCheck`
  - in `lib/format/dates.ts`: `parseDate` = `parseDateTime` and `dayMonth` = `formatShortDate`
- **Done** on `web/0.6-design-tokens` (spec: `ios-port/design-tokens/SPEC.md`).
  - **Decided 2026-12-03:**
    - 23 role tokens (ARCHITECTURE §8), so nothing on screen moved; a one-off alpha uses `fg/<n>`;
    - only the primitives with users now: `Card`, `Section`, `Tag`, `Divider`, `NoticeList`, `SuccessCheck`, `BrandIcon`, `states/NotFound`. The rest is built by the ticket that first uses it: `Avatar` and `Menu` in 0.7, the error states in 0.8, `Field` and `Tabs` in 1.1, `Checkbox` in 1.5 (where `Switch` was expected; see 1.5), `TextArea` in 1.6, skeleton shapes in 2.1, 3.1 and 3.3;
    - two merges changed a few pixels: the sign-in modal's spinners are the shared `Spinner`, and the ticket list's empty and failed states are `EmptyState`.
  - **What changed on the way:**
    - `NoticeBlock` stays in club-membership: it ports TierCheckoutView's private `infoBlock`, not iOS `NoticeList`;
    - every class swap was checked to compile to the same CSS, and every page state to the same computed styles;
    - `src/test/design-system.test.ts` refuses raw `stone-*`, `white` and `black` classes and any `<svg>` outside `Icon`, `BrandIcon` and `Spinner`.

### 0.7 · App shell · `app-shell`

- Route groups `(main)`, `(focus)`, `(auth)` and their layouts.
- `AppShell`:
  - `BottomTabBar` below md, `IconRail` from md, `Sidebar` from lg, `RightRail` slot from xl.
  - Tab badges are wired to counts (0 until 6.2 and 7.1).
  - Tapping the active tab scrolls to the top.
  - The tab bar hides on chat rooms and `(focus)` routes.
- `TopBar` variants: Home, pushed page with back, title only.
- Create (+) opens a `Menu` or sheet with "Create Event" and "Create Club" (iOS `CreateMenuPopup`). Until Stage 5 the items aren't built.
- New primitives, moved here from 0.6: `Avatar` (iOS `ImageSize` 28/32/40/50/60/80, an initial fallback; the Profile tab) and `Menu` (Create +, the account menu that replaces `UserBadge`'s dropdown).
- Signed-out `/`: a welcome page with sign in, register and get the app, using copy from iOS `IntroView`.
- `GetTheAppBanner`: phones, dismissible for 30 days. `StoreModal` stays only for app-only actions.
- `manifest.ts`, icons, `theme-color`, `viewport-fit=cover`.
- **Verify:** the shell at 390, 768, 1024 and 1440; keyboard navigation of the nav; safe areas in the iOS simulator's Safari.
- **Done** on `web/0.7-app-shell`, cut from `web/0.5-query-layer` (spec: `ios-port/app-shell/SPEC.md`).
  - **Decided 2026-12-04:**
    - signed-out visitors get a slim bar (logo, Log in, Get the app from 768 px) instead of the navigation; the welcome page has neither;
    - the destinations later tickets build are "coming to the web" pages with the store buttons (`AppOnlyState`), each replaced by its ticket;
    - Log out is on the Settings page, as on iOS; no account menu, so `Menu`'s first user is Create (+).
  - **Built:**
    - `components/layout/`: `AppShell`, `BottomTabBar`, `SideNav` (the 72 px rail widens into the 244 px sidebar at 1024 px), `TopBar`/`HomeTopBar`, `BackButton` + `NavigationTracker`, `PageContainer`, `GetTheAppBanner`, `SignedOutBar`, `ShellCounts` (0 until 6.2 and 7.1), `nav.ts` with its rules tested;
    - `components/ui/Avatar` and `Menu`; `components/app-store/StoreButtons`, `AppOnlyState`;
    - `features/auth`: `WelcomePage` (iOS `IntroView`, with its collage), `AccountChecks` (the profile checks `UserBadge` ran, now on every page), `SignInButton`; `features/settings/LogOutButton`; `lib/query/users.ts` (`meQuery`);
    - `manifest.ts`, `icon.png`, `apple-icon.png`, `favicon.ico` from the iOS app icon; `viewport` (`theme-color`, `viewport-fit=cover`).
  - **Small differences:** the inbox is labelled "Chats" (iOS's title); the banner remembers its close in a cookie, so the page renders right from the first paint; the right rail (≥ 1280 px) is a page-level column Home adds with 2.1; closing search when Home is tapped again comes with 2.6.
  - **Also fixed (0.5's cache):** a read that stays enabled across a sign-in while already signed in (the About-you step) is read again after the cache is emptied (`readEmptiedAgain`, tested).

### 0.8 · Routes and links · `routes-and-links`

- Pages move to `(main)/event/[eventId]` and `(main)/club/[clubId]`.
- `next.config.js` redirects `/event?id=` and `/club?id=` there (permanent, with a `has` query rule).
- `/in-app/event`, `/in-app/club` and the tier links render the same page in place, with `<link rel="canonical">` to the path URL.
- `/in-app/user` asks a signed-out visitor to sign in.
- `generateMetadata` (title, description, OG image from the first photo) for event and club.
- `sitemap.ts`/`robots.ts`; `not-found.tsx` and `error.tsx` per group.
- `components/states/`, moved here from 0.6: `ErrorState` (with retry), `ServerError` and `Offline`, with iOS's copy (`InternalServerErrorView`, `NoInternetConnectionView`); `NotFound` exists.
- `lib/links`: `shareUrl(kind, id)` always produces `https://app.togeda.net/in-app/<kind>?id=`, encoded. Every share and copy-link uses it.
- **Verify:** old links, `/in-app` links and new links all land on the right page; the share button produces `/in-app` links.
- **Done** on `web/0.8-routes-and-links`, cut from `web/0.7-app-shell` (spec: `ios-port/routes-and-links/SPEC.md`).
  - **Decided 2026-12-04:** the sitemap lists only the home page (the backend has no list of public events; revisit in 8.5); `/in-app/user` waits for 1.9.
  - **Built:**
    - the pages moved (`git mv`) into `(main)` with the shell's `TopBar` (Back to `/`); their phone bars sit above the tab bar; the blurred photo is a sticky layer inside the page, so it never covers the shell's bars;
    - `next.config.js`: `rewrites()` for the share and tier links (the legacy redirects moved to the middleware on 2026-12-04), so `src/app/in-app/` is gone; `UserBadge` and the three temporary layouts are gone;
    - `lib/links`: `urls.ts` (`SITE_URL`, `shareUrl`, `eventPath`, `clubPath`, `canonicalUrl`, `withoutParams`), `app-link.ts` (iOS `transformURL`: the app link from an `/in-app` address, every id encoded; `AppRedirect` and `StoreModal` use it), `metadata.ts` (`entityMetadata`);
    - `generateMetadata` on both pages (one cached backend read shared with the page), the root title template "%s · Togeda", `robots.ts`, `sitemap.ts`;
    - `components/states`: `ServerError` (iOS's copy and retry timing: 5 s, then 10 s, at once when the tab is shown) in `error.tsx` for the root, `(main)` and `(focus)`; `Offline` as a full-screen cover while offline (`OfflineGate`, the page under it `inert`); `NotFound kind="page"` with Go Back; a `(main)/[...missing]` catch-all so every 404 renders inside the shell.
  - **What changed on the way:**
    - a trigger (`join`, `tiers`, `priceChange`, Stripe's return values) now leaves only itself in the address; before, the page reset it to `?id=`;
    - the legacy redirect kept a harmless `?id=` (Next passes the whole query on). Fixed on 2026-12-04, after the Stage 0 merge: the middleware redirects and drops `id`;
    - `ErrorState` (with retry) waits for the first list that needs one: an error page can't tell a backend outage from a bug, so it always shows `ServerError`;
    - iOS also covers the whole app when an action hits a server outage; on the web a failed action keeps its own error message.

### 0.9 · App config · `app-config`

- `lib/config`: `config` (GET `/app/config?platform=`), cached 5 minutes on the server.
- It provides `offPlatformLinks` (falling back to iOS's bundled version-2 list in `GeneralData.swift:181-272`) and `deviceBlocking.enabled`.
- The platform value waits on B4; until then send `IOS`, with a comment.

---

## Stage 1 · Accounts and profiles

### 1.1 · Auth pages · `auth-pages`

Routes `/login`, `/register`, `/verify`, `/forgot-password`, plus an in-context `AuthDialog` that wraps the same forms and resumes the action after sign-in.

New primitives, moved here from 0.6: `Field` and `Tabs` (segmented control). `TextArea` moves to **1.6** (the ≤4,000-character appeal) and `Switch` to **1.5** (`visibleGender`): neither has a caller in the sign-in pages, where every input is single-line and the email-updates control is a checkbox, as on iOS. The forms are built on `Field`, and `AuthModal`'s four auth screens go away — the About-you step stays behind as `ProfileSetupModal` until **1.5** turns it into `/onboarding`, because without it a brand-new account could not finish a profile.

**Not blocked on B7.** The owner decided (2026-12-07) to build on today's Cognito-direct sign-in. Two of B7's three asks are already met by it — no password or refresh token ever enters a URL, and Cognito's `__type` gives a real error code — so what is actually lost is the backend's own ban check at sign-in: a banned account signs in here and is refused by the first backend call that enforces it. **1.6** shows that state. The one consequence inside 1.1 is that a *disabled* Cognito account is told apart from a wrong password by matching the message text, because Cognito answers `NotAuthorizedException` for both; it is commented, and if AWS rewords the string the person simply sees "Incorrect email or password".

**Login:**
- Email must be valid and the password ≥6 characters.
- "User is not confirmed" → verify. "User is disabled" → the blocked message.
- Google sign-in.

**Register:**
- Password rules: ≥8 characters, upper case, lower case, a digit, a special character, no spaces. The character class is iOS's wide one, verbatim from `RegistrationView.swift:297` — `^ $ * . { } ( ) ? [ ] - ! @ # % & / , > < ' : ; | _ ~ ` + =`. (The narrow `[!@#$&*]` this line used to name exists in exactly one iOS file, `ChangePasswordView.swift:250` — ticket **1.10**'s — and is stale from 2024, left behind when `5c519e9` widened the set in January 2025. The inconsistency between the two screens is 1.10's to settle.) The rules are duplicated three times in iOS; one copy lives in `src/lib/validation/password.ts`, with tests covering all 30 characters, because the routes' zod schemas share it and `lib/` may not import `features/`.
- The email-updates box starts unticked. The choice is kept until onboarding sends it as `subToEmail` (iOS `86c803e`, `EmailSubscriptionChoiceTests`). On the web it lives in an httpOnly cookie, **24 hours**, not localStorage: the server writes it once the sign-in succeeds, keyed to the account that signed in, and `/api/users/me/profile` reads it back only for that account and then deletes it. A forgotten choice means unsubscribed — the safe direction.
- An email that's already taken → login.

**Verify:** a 6-digit code, with resend after 30 s.

**Forgot password:** `userExistsWithEmail` → `isUserRegisteredFromThirdParty` (Google and Apple accounts are told to use that button) → `forgotPassword` → `confirmForgotPassword`. The first two stay on the backend, which is the only side that knows about social accounts; the last two go **straight to Cognito**, because the backend's `confirmForgotPassword` takes `newPassword` in the query string and URLs land in access logs — B7's own objection, which B7 does not cover for that endpoint. All four sit behind one route pair (`/api/auth/password/check`, `/api/auth/password/reset`) so the prechecks cannot be skipped, with 3/min per IP on the check: it is the only guard on both account enumeration and emailing a stranger.

**iOS sources:** `Authentication/View/IntroView.swift`, `Login/*`, `Registartion/RegistrationView.swift`, `RegistrationCodeView.swift`, `Services/AuthService.swift`.

**Endpoints:** Cognito (plain fetch), `login`, `signUp`, `confirmSignUp`, `resendEmailConfirmationCode`, `forgotPassword`, `confirmForgotPassword`, `userExistsWithEmail`, `isUserRegisteredFromThirdParty`, `googleSignIn`.

**Web:** the existing `AuthModal` steps become these pages. Four of its six screens go; the About-you step and the Google-profile check stay as `ProfileSetupModal` for 1.5. After 0.1 the validation rules, city search and photo crop are already separate (`features/auth/logic`, `hooks/`). `returnTo` must be safe, and nothing else goes in a URL: `/verify` and forgot-password step 2 carry the email and password in memory, in a provider that lives in the `(auth)` layout, and show a designed cold-open state when opened directly.

### 1.2 · Apple sign-in · `apple-sign-in`

Sign in with Apple JS (popup), then `appleSignIn`. It needs B1 and an Apple Services ID with the `app.togeda.net` return URL. First and last name come from Apple on the first sign-in only, so pass them to onboarding, as iOS does. Add Apple's script and popup origins to `src/lib/http/csp.ts`.

### 1.3 · Media pipeline · `media`

- **`PhotoPicker`:**
  - N slots (6 by default), multi-select fills the free slots in order (`PhotoPickerViewModel.batchTargetSlots`).
  - Drag to reorder, with a keyboard alternative.
  - "Use profile picture as cover" where iOS offers it.
- **`ImageCropper`:** `react-easy-crop`, fixed 600 × 1000 (`CROPPING_WIDTH`/`HEIGHT`), with a batch review for several picks (iOS `BatchCropView`).
- **Encoding:** downsample to ≤2048 px, re-encode to JPEG 0.9 on a canvas. Re-encoding strips EXIF, including GPS. Chat images get height ≤1000.
- **Upload:** `/api/uploads/presign` (bucket allow-list: post, club and profile photos; uuid key; type and size checked) → PUT to S3 → the final URL is built from the bucket and key, as iOS does. Progress, retry of failed items only, and cancel. If the browser PUTs to S3 itself, add the buckets to `connect-src` in `src/lib/http/csp.ts` (today the server uploads).
- **`ImageViewer`:** full screen, swipe, keyboard arrows, download.
- **Endpoint:** `generatePresignedPutUrl`.
- **iOS:** `Components/PhotosView/*`, `Helpers/ImageHelpers.swift`, `Services/ImageService.swift`.

### 1.4 · Places · `places`

- **City and place lookups run on our server** (decided 2026-12-07, reversing the 2026-12-03 decision to call Google from the browser): three `defineRoute` routes, `GET /api/places/suggest`, `/resolve` and `/reverse`, over Google Places (New) and Geocoding, with a server-side key (`GOOGLE_MAPS_SERVER_KEY`) and a rate limit each.
  - **Why:** a `NEXT_PUBLIC_` key pays for billed Places requests behind nothing but a forgeable referrer check. Our own routes keep the key off the browser and need no referrer entry, so the dev port stops blocking QA. The rate limits raise the cost of abuse rather than capping the bill (per IP, from a forgeable header, in a per-instance store): the daily quota cap in Google Cloud is what bounds the spend.
  - The browser's Google Maps JS loader and the CSP entries from Google's Maps CSP guide (`*.gstatic.com` images and fonts, `worker-src blob:`) move to **2.7**, the first ticket that renders a map.
  - 1.4 makes the CSP narrower instead: `nominatim.openstreetmap.org` and `maps.googleapis.com` both leave it, because nothing in the browser calls out any more.
- `PlaceSearch` in two modes:
  - **cities** for the feed, onboarding and profile: city plus country, biased toward places within about 1,000 km of the user (a bias rectangle: Google caps a bias circle at 50 km).
  - **places** for venues and map search.
- Reverse geocoding. Its first UI consumers are 2.2 and 5.2, so it ships unit-tested only.
- Replaces the ad-hoc Maps script loading in `AuthModal` (now `features/auth/hooks/useCityAutocomplete.ts`), which is deleted.
- That hook also asks for the browser's position as soon as the register screen opens, with no user action, and sends it from the browser to `nominatim.openstreetmap.org`. iOS asks for no position on its city step, so the replacement asks for none either; 2.2 adds the user-pressed "Current location".
- Sends the profile's city as iOS does: `name` = "City, Country", no `address` (iOS `LocationPickerViewModel:186`, `RegistrationViewModel:35-42`).
- Error copy from iOS `LocationSearchSheet`: "Choose a city or town.", "No cities match", "Couldn't search right now".
- **Needs from the project owner:** Places API (New) and the Geocoding API enabled on the Google Cloud project, and a daily quota cap per API. Without them the field shows "Couldn't search right now"; nothing else breaks.

### 1.5 · Onboarding · `onboarding`

The `/onboarding` steps, in iOS order. Each step is a page of one flow with a progress bar and back. There is a "Log out" escape.

| # | Step | Rule |
|---|---|---|
| 1 | name | first and last ≥3 characters, letters only; Apple pre-fills |
| 2 | birth date | DD/MM/YYYY, ≥18, ≤120; sent as noon UTC (`DateHelpers`) |
| 3 | gender | plus a "visible" tick box — **`Checkbox`'s first caller**, so 1.5 built it. Not `Switch`: iOS draws `checkmark.square.fill`, and a switch would say the setting applies at once when it is really part of the form |
| 4 | city | city plus country (`places`) |
| 5 | occupation | ≤50 characters, with autocomplete from iOS `occupations` |
| 6 | photos | ≥1 of 6 |
| 7 | interests | 5–20 |
| 8 | referral code | optional |

- **Submit:** `addBasicInfo` with `subToEmail` from 1.1 — the route already reads that choice from its own cookie and clears it, so the step sends no `subToEmail` field of its own. The device type waits on B4.
- **The gate:** `(main)/layout.tsx` sends signed-in users without basic info here (`hasBasicInfo`), and `SIGNED_IN_PATHS` in `src/middleware.ts` gets its first entries (1.1 needed none).
- **It replaces `ProfileSetupModal`** (`features/auth/components/`), which is what 1.1 left of `AuthModal`: the same fields, still on the old `inputCls` strings rather than `Field`, with 1.3's photo picker and 1.4's city field inside it. Delete it here.
- **The pending join is carried across** (the owner's call, 8 December 2026): `src/hooks/usePendingJoin.ts` writes `?join=1` beside the event or club when the auth dialog opens for an action that only *opens* a sheet, and `returnTo` brings it back after the eight steps, so the sheet re-opens where the person left off. It carries nothing but "open the sheet" — they still confirm — and the club's one-tap free join is left out on purpose, because re-opening that would be joining.
- **iOS:** `Authentication/Registartion/Registration*View.swift`, `RegistrationViewModel.swift`, `Helpers/Checkers.swift`.

**What 1.5 left** (`web/1.5-onboarding`):
- `/onboarding` is one `(focus)` route with eight step components, the step pushed to the address so Back walks the steps; the answers live only in memory, so a reload starts again at step 1, and each step opens on its own first control.
- The gate is in two halves: `(main)/layout.tsx` on the server (`hasBasicInfo`, which fails open) and `AccountChecks` in the browser, both sending people to `/onboarding?returnTo=…`. The middleware gained `SIGNED_IN_PATHS` and sets `x-pathname`, because a layout is not told which page it is wrapping.
- The two catalogues are in `src/lib/catalog/` (129 interests with their category, 152 occupations) and the shared field rules in `src/lib/validation/profile.ts` — both in `lib/`, because the route's zod schema shares them.
- Apple's name arrives in an httpOnly cookie: `features/auth/logic/apple-name.ts` and `server/apple-name.ts` are **1.2's files, written here** because 1.2 is blocked on B1. 1.2 must use them, not write a second copy.
- `ProfileSetupModal` is gone, and with it the last of `AuthModal`.
- `deviceType` is still unsent: there is no `WEB` in the spec's enum until **B4**.

### 1.6 · Account block · `account-block`

- **Trigger:** a 403 with a `caseId` (not an event or club ban) from any route → `{ code, caseId }` → the client signs out and goes to `/blocked`.
- **Sign-in itself does not carry the trigger.** 1.1 signs in straight to Cognito, so the backend's ban check does not run there: a banned account signs in and is refused by its first backend call. That first refusal is this ticket's entry point, and a Togeda ban has no visible state at the login form until backend ticket B7 moves sign-in onto `/cognito/login`. Google sign-in is the exception — it goes through the backend and is checked at once.
- **`/blocked`:**
  - case number and an expandable reason (`fetchBlockCase`)
  - appeal: ≤4000 characters; name and email from the case; a note when the email differs; resend cooldown — **`TextArea`'s first caller**, so 1.6 builds it (moved here from 1.1)
  - refresh status with a countdown
  - it leaves only when the case is active again
- The case is kept in an httpOnly cookie, so it survives sign-out, as iOS keeps it in the keychain.
- **Endpoints:** `fetchBlockCase`, `appeal`; `submitDeviceCheckToken` depends on B6.
- **iOS:** `Components/Sheets/BlockedDeviceView.swift`, `AuthService.handleBlock`, `android-handoff/device-block/`.

### 1.7 · My profile · `my-profile`

The `/profile` tab:
- photo carousel, name, occupation, age, city
- stats: Friends (→ friends), Events (→ `/user/[me]/events`), Likes and No-shows (→ reviews)
- Edit and Wallet buttons
- About (tags, badges with their definition sheet)
- badge task card with progress and a referral code copy
- Events and Clubs tabs with create buttons (until Stage 5 they open the Create menu)
- menu: Settings, Share

Skeletons follow iOS `UserProfileSkeletonView`.

**Endpoints:** `getUserInfo`, `getUserPosts`, `getUserClubs` (15), `getUserNoShows`, `receivedRatingsForParticipatedEvents`, `getBadges`, `getBadgeTasks`, `getBadgeSupply`, `getFriends`.

**iOS:** `Core/ProfileView/View/ProfileView.swift`, `Tabs/*`, `ProfileViewModel.swift` (`BadgeTaskSelectionTests`).

**Built** on `claude/1-7-my-profile-b811f9` (spec: `ios-port/my-profile/SPEC.md`). What the ticket found:
- The badge **definition sheet has no iOS counterpart**: iOS's badge chips do nothing. On the web a chip that carries a `description` opens a sheet with the badge's title and that description; a chip without one is plain text, not a button.
- `getFriends` is read **for its `listCount` only** — the list itself is 6.1's. Likewise `receivedRatingsForParticipatedEvents`, whose rows are 3.6's.
- The screen needs **six** destinations, not the four the stats name: the Clubs strip's View All goes to `/user/[id]/clubs` (iOS `allUserGroups`), and Edit and Wallet have their own pages. All six are "coming to the web" stubs until 1.8, 1.9, 6.1, 3.6 and 5.1.
- The strips' create buttons lead to `/create/event` and `/create/club` (the Create menu's own destinations), so Stage 5 replaces one pair of paths.
- `BadgesTab` and `VerifyPhoneProfileTab` are commented out in `ProfileView` and were left out.

### 1.8 · Edit profile · `edit-profile`

`/profile/edit`:

| Field | Rule |
|---|---|
| Photos | ≥1, max 6, reorderable |
| First and last name | ≥3 characters, letters only |
| Occupation | 3–50 characters, autocomplete |
| City | |
| Gender | plus a visible toggle |
| Interests | ≥5 |
| Email | read-only, with a Change Password link |
| Birthday | editable **once** (`hasBirthdayBeenEdited` → `updateBirthday`, age 18–120) |
| About | education, workout, relationship and personality pickers; height 60–280 cm |
| Socials | Instagram, TikTok, X, LinkedIn |
| Email updates | opt-in |

Save (`patchUser`) is enabled only when something changed.

**iOS:** `EditProfileView/*`, `EditProfileViewModel.swift`, `GeneralData.swift` lists.

### 1.9 · User profile · `user-profile`

`/user/[userId]` (your own id redirects to `/profile`), also the target of `/in-app/user` when signed in.

**Moved here from 0.8 (decided 2026-12-04):** `/in-app/user` (a `rewrites()` entry, and a sign-in step for a signed-out visitor), and the profile share host: iOS shares profiles as `https://api.togeda.net/in-app/user?id=` (`StringHelpers.swift` `createURLLink`), which the backend answers itself, while events and clubs use `app.togeda.net`. Decide whether the web's profile Share follows iOS or points at the web page; `shareUrl` takes `"event" | "club"` until then.

**States:**
- you blocked them
- deleted user
- blocked from Togeda (hidden for everyone on the web)
- friends-only events and clubs tabs
- Instagram visible only to friends

**Friendship actions:** Add (`sendFriendRequest`), Cancel (`cancelFriendRequest`), Respond (`acceptOrDenyFriendRequest`), Remove (`removeFriend`), Message (→ chat, Stage 7; "Open in the app" until then).

**Other:** mutuals (`getMutualFriendsWithUser`), share, report (2.5), block (`blockUser`).

**iOS:** `UserProfileView.swift`.

### 1.10 · Settings · `settings`

`/settings` menu:
- Edit Profile, Saved, Wallet, My Memberships, Privacy, Blocked users
- Website, Instagram, Privacy Policy, Terms (`TogedaLinks`)
- Contact us and App Feedback (`mailto:`)
- Log out
- version

**Sub-pages:**

| Page | What | Endpoints |
|---|---|---|
| `password` | change password | `changePassword`, with the 1.1 rules |
| `privacy` | events and clubs friends-only | `updatePrivacy` |
| `blocked` | unblock people | `getBlockedUsers`, `removeBlock` |
| `saved` | saved events | `getUserSavedPosts`, via `usePagedList` |
| `delete-account` | `hasPaidPosts` blocks deletion; optional feedback (`submitAccountDeletionFeedback`); type "{FirstName} Delete" → `deleteUser` → sign out | |

**iOS:** `Core/ProfileView/View/Settings/*`, `UserSettingsView.swift`.

---

## Stage 2 · Discovery

### 2.1 · Feed · `feed`

Home (`/`, signed in) with the Events, Clubs and Friends pills (iOS `TypeFilters`).

| Feed | Endpoint | Page size | Empty state |
|---|---|---|---|
| Events | `getAllPosts` | 15 | 😎 "No events currently in this area" + Create Event |
| Clubs | `getAllClubs` | 30 | 🗿 + Create Club |
| Friends | `getActivityFeed` | 30 | 🥳 |

- **Paging:** the next page loads 7 rows before the end. Events are de-duplicated, and a page of only duplicates loads the next one at once.
- **States:** skeletons, error with Refresh (👀), "No more posts". The card skeleton is new here (moved from 0.6; iOS `CardSkeleton`).
- **EventCard (iOS `PostCell` parity):**
  - image, owner header
  - tags: price, date, time, participants, city truncated at 25, access, "Confirm Location", "Tier Limit"
  - join icon → join sheet
  - directions (only when participating or the event isn't ask-to-join)
  - share; save (`saveOrUnsavePost`, optimistic); ⋯ menu with Share and Report
- **ClubCard:** member avatars, tags, join → club join sheet or tier manager.
- **Desktop:** a card grid. The right rail shows friends' activity and your next events.
- **Refetch:** after more than 10 minutes away, the feeds reload from page 0 (iOS foreground rule).
- **iOS:** `Core/Home/View/HomeView.swift`, `EventsFeedView`, `ClubsFeedView`, `FriendsFeedView`, `PostCell`, `PostTags`, `ClubCell`, `ClubCellTags`, `Managers/PostsViewModel.swift`, `ClubsViewModel.swift`, `ActivityViewModel.swift`.

### 2.2 · Feed location · `feed-location`

- **City button label:** the city, "Near you" or "Locating…".
- **Location sheet:**
  - Current location: `navigator.geolocation`, only after a user action, with a denied state and the "Location is off" bubble here only.
  - Recent cities (5, with Clear and ×).
  - City search (`places`).
- **The location-optional rules (iOS memory):**
  - The feed works without location, using a picked city; the profile city is offered first.
  - The city never stands in for GPS in check-in or travel mode.
  - A picked city stays selected even if location is granted later.
- Stored in localStorage through `lib/storage` (zod), and cleared on sign-out.
- Port `FeedLocationStoreTests.swift`.
- **iOS:** `Components/FeedLocation/*`, `LocationOffSheet.swift`, `LocationSearchSheet.swift`.

### 2.3 · Feed filters · `feed-filters`

- **Filter sheet:** Cancel, "<Type> Filters", Reset.
- **Sort:**
  - Events: Trending (`TRENDING`), Newest (`NEARBY_NEWEST`, the default), Location (`LOCATION`).
  - Clubs: Newest (`CREATED_AT`), Location.
  - All values are on the prod spec.
- **Time:** Anytime, Today, Tomorrow, This Week, This Month, This Year, Custom (end ≥ start + 15 min).
- **Distance:** 1–300 km plus "Any distance" (sends 3,000,000).
- **Categories:** 9.
- **"Remember these filters":**
  - The toast says "Filters saved until you change them" or "Saved filters removed".
  - Expired custom ranges fall back to Anytime.
  - Categories that are no longer offered are dropped.
- The filter button shows a dot when filters are set.
- Port `FeedSortTests`, `FeedFilterStoreTests`.
- **iOS:** `Components/AllInOneFilter/*`, `Models/Filter.swift`, `Models/Interests.swift`.

### 2.4 · Sharing · `sharing`

- **`ShareSheet`** for events, clubs and profiles:
  - Copy link (always `/in-app`, with a "Link copied" toast).
  - Web Share where available.
  - "Share to chats" appears in 7.7.
- **Calendar:** Google Calendar plus `.ics` (exists in `event-join/logic/calendar.ts`).
- **iOS:** `Components/SharePost/ShareView.swift`, `Helpers/StringHelpers.swift` `createURLLink`.

### 2.5 · Reports · `reports`

- **`ReportSheet`:** one engine, with a reason tree per type, all ending in `sendReport`.

| Type | Reasons |
|---|---|
| Event | photos (4 reasons), abusive text, advertising, scam (6 reasons), other |
| Club | photos, abusive text, advertising, other |
| User | photos, fake profile, impersonation, in person (harassment, physically hurt, other; with evidence), other (with evidence) |

- **Evidence:** up to 10 photos at 1500 px height through `media`. Their URLs are appended to the description, as iOS does.
- **Hide event:** `hideOrRevealPost` (only when not participating), with the hidden page and Unhide.
- **iOS:** `Core/Report/View/*`.

### 2.6 · Search · `search`
- **Guard it (QA-FINDINGS 17.1):** `/search` answers 200 signed out today, because the stub holds nothing.
  Add `requireSession()` when real results land — the `(main)` layout turns nobody away.

- `/search` on desktop; on phones a search overlay from the Home top bar (iOS).
- **Segments:** Events, People, Clubs (`searchPosts`, `searchUsers`, `searchClubs`), page size 15.
- **Query:** 1 s debounce as in iOS, trimmed (`trimAndLimitWhitespace`); stale replies are dropped.
- **States:** recents when the query is empty; skeletons; "No events/people/clubs found".
- **Recents:** 10 per segment in localStorage. Opening one re-fetches it first and drops it with "no longer available" on a 404.
- **iOS:** `Core/Search/*`, `Core/Home/ViewModel/HomeViewModel.swift`, `RecentSearchesViewModel`.

### 2.7 · Map · `map`
- **Guard it (QA-FINDINGS 17.1):** `/map` answers 200 signed out today. Add `requireSession()` with the real map.

- **Map:** Google Maps JS with `@googlemaps/markerclusterer` (approved). Markers show an avatar and title; clusters show "+N more".
- **Data:** `findPostsInVisibleRegion` through a port of `MapTileCache`:
  - even zoom buckets 4–14
  - page 30, at most 3 pages per tile; 50 at country or world zoom
  - fresh for 180 s
  - at most 400 posts, least recently visible evicted
  - requests 600 ms after the camera settles
  - Write tests for `TileKey` (iOS has none).
- **Previews:**
  - Phone: the bottom carousel. The tapped event comes first, then the rest by distance; paging selects the pin.
  - Desktop: a side list.
- **Search:** place search moves the camera to a 5 km region.
- **Starting point:** GPS, else the feed city. The locate button is disabled with an explanation when location is off.
- **iOS:** `Core/MapView/*`.

---

## Stage 3 · Events

### 3.1 · Event page · `event-page`

Signed-in parity of `/event/[eventId]`. The public view stays as it is. The hero and page skeleton is new here (moved from 0.6).

**Loads in parallel:** `getPostById`, the club (when `clubId`), join requests or the waitlist count, `getPostParticipants`, `getMutualFriendsInPost`.

**Info rows (`AllEventTabsView`):**
- club card with allowed tier badges
- date (calendar)
- location (directions)
- participants card: count/max, mutuals, "N Waiting"
- check-in notice, with the location-off variant
- access
- price: range, Free or Paid

**Description:** `ExpandableText` with `LinkGuard`.

**Map and address:**
- The address is hidden ("revealed upon joining") for ask-to-join events when you're not participating.
- The server sends coarse coordinates in that case. This fixes the known exact-coordinates issue.

**Interests.**

**States:**
- not found
- not available (`blockedForCurrentUser`)
- hidden
- removed (tile plus caption)
- "treat as started when `fromDate` has passed"

**Top bar:**
- Go to chat or Create chat (`createChatForPost`). Until Stage 7 these say "Open in the app".
- Owner: Edit (5.7) or Recreate (5.4).
- Menu: Share, Report, Hide.

**iOS:** `Core/EventView/View/EventView.swift`, `Components/AllEventTabsView.swift`, `ViewModel/EventViewModel.swift`.

### 3.2 · Event join, delta · `event-join-delta`

- Compare `features/event-join` with iOS head: `EventJoinRules.swift`, `EventJoinSheet`, `EventManagePages`, `JoinEventWelcomeView`, and the commits after the last `ios-port/LOG.md` entry.
- Port the differences. Keep the join-sheet decisions (iOS memory).
- Merge `isTicketed` (`tickets/logic/ticketing.ts`) and `isTicketedEvent` (`event-join/logic/rules.ts`): they are the same rule.
- **Welcome sheet:** adding to the calendar exists; sharing into chats comes in 7.7.

### 3.3 · Event people · `event-people`

**`/event/[id]/participants`:**
- All and Mutual tabs, search (`searchPostParticipants`), page 15.
- The person-row skeletons are new here (moved from 0.6; iOS `UserListSkeleton`).
- **Host and co-host:**
  - arrival Arrived, Not Shown or Reset (`updateParticipantLocationStatus`); Reset is allowed after the end
  - Remove, or Remove and Ban for free events (`removeParticipant`), then pull people in from the waitlist
  - ticket pills → `ParticipantTicketsSheet`, with per-ticket check-in (`updateParticipantArrivals`)
- **Host only:**
  - Make or remove co-host (`addCoHostRole`, `removeCoHostRole`)
  - Kick & Refund on paid events (`refundParticipant`, Refund and Ban or Refund Only)
  - Apply No-Show, once after the end (`applyNoShows`)
- **Participants:** Report user.
- **Ticket visibility:** hosts see everyone's, a participant sees their own, other rows show "+N guests".

**Other lists:**
- `/requests`: Accept or Deny (`acceptJoinRequest`). An accepted request moves into the participants list. Each row shows expiry and tickets.
- `/waitlist`: read-only (`getWaitRequestParticipants`).

**Built on:** `PeopleList`, `PersonRow`, `Menu` (the web form of swipe actions).

**iOS:** `UsersListView`, `UserJoinRequestsView`, `UserWaitingListView`, `Tickets/ParticipantTicketsSheet.swift`, `EventViewModel` helpers. Beware the naming trap: `getEventParticipantsWaitingList` returns **join requests**.

### 3.4 · Moderation · `moderation`

- `BannedList` for events and clubs: page 20; event uses `getBannedUsers`/`unbanUser`, club uses `getBannedUsers_1`/`unbanUser_1`.
- `RemovedNotice`, and the `isBan` handling across routes.
- **iOS:** `Core/Bans/*`.

### 3.5 · Event host actions · `event-host-actions`

**Owner bottom bar:**
- "Delete the Event" when the event has a date
- Start or Stop when it doesn't (`startOrEndPost`)
- "Ended" when it has ended

These run through the join sheet's host pages, which exist in part.

**Other actions:**
- Delete (`deletePost`), blocked when paid with more than 1 participant.
- Chat permissions after the end (`updateChatPermission`).
- Recreate → `/create/event?recreate=<id>` (5.4).

### 3.6 · Reviews · `reviews`

**`/event/[id]/review`:**
- Not the host: 1–5 stars (required: "Please select a rating!") and an optional comment → Next.
- Rate participants: a like per person with an optional comment (`getPostParticipants`, page 15).
- **Finish:** `ratePostParticipant` for each like, then `ratePost` (not the host), then `removeNotificationForRatePost`.
- The host goes straight to rating participants when there are more than 1.

**`/user/[id]/reviews`:** no-shows (15 days), likes, average (`receivedEventRatingsAverage`), comments (`receivedEventRatings`).

**iOS:** `Core/NotificationView/View/Rating/*`, `RatingViewModel.swift`, `ReviewProfileView`. The iOS review deep link is broken (see the iOS map); on the web, the review comes from the notification row and the event page.

---

## Stage 4 · Clubs

### 4.1 · Club page · `club-page`

Signed-in parity of `/club/[clubId]`:
- **Loads:** `getClubById`, members (30), mutual count, club events (15).
- **Buttons by status:**
  - Waiting (opens the sheet)
  - Joined, or View tiers when the club has tiers
  - Invite
  - Removed
  - Join: the sheet, or inline for free open clubs
- **Top bar:** Create event (+) for permitted members (→ 5.4 with `?club=`), Go to chat or Create chat (`createChatForClub`), owner Edit (5.8), menu with Share and Report.
- **Sections:** members (10 + View All), about, events, location.
- **iOS:** `Core/Club/View/ClubView.swift`, `MainClubView`, `ClubViewModel.swift`.

### 4.2 · Club people · `club-people`

**`/club/[id]/members`:**
- Tabs All, Mutual, and No-Tier (admins of tiered clubs, `getMembersWithoutActiveSubscription`); search (`searchClubMembers`).
- **Owner:**
  - Make or remove admin (`addAdminRole`, `removeAdminRole`)
  - Change Tier, free tiers only (`assignFreeTierToMember`); a member on a paid tier can't be changed
- **Admin:** Remove, or Remove and Ban (`removeMember`), with the copy about auto-refunding the last paid payment.

**`/requests`:** Accept or Deny (`joinRequest`), from the list `getJoinRequestParticipants_1`. Banned lists come from 3.4.

**iOS:** `ClubMembersListView`, `ClubJoinRequestsView`, `ChangeMemberTierSheet`.

### 4.3 · Club membership, delta · `club-membership-delta`

- Compare `features/club-membership` with iOS head: `ClubJoinSheet`, `ClubTiersListView`, `TierCheckoutView`, `SwitchTimingView`, `TierPriceChangeView`. Port the differences.
- Tier switches stay immediate on the web (app-preview memory).
- **`/settings/memberships`:** `getMySubscriptions`, with statuses Active, Payment due, Incomplete, Canceled, "Ends …" and "Switching …". A row opens the club's tier manager.

### 4.4 · Club events · `club-events`

`/club/[id]/events`: `getClubPosts` through `usePagedList`, rendered as `EventCard`s.

---

## Stage 5 · Create and edit

### 5.1 · Wallet · `wallet`

- **`/settings/wallet`:** a port of `WalletStatus.resolve` with `WalletStatusTests`.
  - States: checking, failed, not connected, unfinished, needs attention, in review, rejected, ready.
- **Connect:** `createAccount` or `updateAccount` → `getOnboardingLink`, then re-checks on return.
  - **Open question (QA-FINDINGS 16.3):** this line said "same tab"; the B5 ticket says a **new** tab,
    re-checking when the wallet regains focus. New tab matches iOS. Decide here.
  - **Required (QA-FINDINGS 16.4):** read `?stripe=return` and `?stripe=refresh` on `/settings/wallet`.
    Without it, a finished Stripe onboarding lands on a page that looks like nothing happened.
- **Other:** a Stripe dashboard link once details are in; "Use a different account" is blocked by `hasPaidPosts`; the "How it works" sheet.
- **iOS:** `Stripe/StripeAccountDetailsView/*`, `Stripe/Wallet/*`, `Managers/UserViewModel.swift`.

### 5.2 · Location picker · `location-picker`

- A map with a centre pin that lifts while panning.
- Search (`places`) and reverse geocoding (300 ms).
- "Zoom in to pick a spot" when zoomed out past 1°; locate button; a confirm block.
- Used by create and edit for events and clubs.
- **Travel mode:** if the venue is more than 500 km from your GPS, the creator's coordinates are sent. GPS only, never the city. Port `TravelModeTests`.
- **iOS:** `Components/LocationPicker/*`.

### 5.3 · Description editor · `description-editor`

- Text with markdown links: a link label sheet to rename or open, and a 5,000-character counter.
- The off-platform note when a flagged link is typed.
- Port `LinkTextEditorTests` (`Helpers/LinkDetection.swift` `attributedDescription`/`serializeDescription`) and the 5 `OffPlatformLink*Tests`.
- **iOS:** `Components/OffPlatformLinks/*`, `LinkTextEditor`, `DescriptionView`.

### 5.4 · Create event · `create-event`

`/create/event` (focus layout; X asks Save as Draft or Erase All once there are changes, see 5.9).

**Fields:**

| Field | Rule |
|---|---|
| Title | 5–70 characters, no newlines |
| Description | 5.3 |
| Photos | 6 slots (1.3) |
| From | ≥ now + 15 min |
| To | from + 30 min to from + 30 days; defaults now + 1 h and now + 2 h |
| Location | 5.2 |
| Accessibility | Public or Private; Ask for permission; Joining Deadline (`allowJoinAfterStart = !deadline`) |
| Interests | ≥1, a warning above 20 |
| Attach to Club | `getClubsWithCreatePostPermission` (15); owners of tiered clubs then pick tiers (`getClubTiers`) |
| Participants | 2 to 1,000,000, or no limit |
| Chat and share permissions | ALL, ADMINS_ONLY or REQUIRES_APPROVAL; a 503 shows a warning |
| Confirm Location | 50 m; disabled for paid events |

**Create:**
1. Upload the photos.
2. `createPost`.
3. `getPostById`.
4. Open the share sheet.

Warnings appear only after tapping the disabled Create button.

**Recreate:** prefill from `?recreate=`; iOS's missing-photos quirk isn't copied.

**iOS:** `Core/CreateEventView/*`, `CreateEventViewModel.swift`, `Components/CreateEventClubWrapper/*`.

### 5.5 · Tickets, host side · `tickets-host`

**Ticket types:**
- Up to 30.
- Name ≤40 characters, description ≤200, price €1–2000, capacity ≤6 digits, sales period.
- Price is locked once a ticket has sales; capacity can't drop below sold.
- Save order: stop selling (`deleteEventTicket`) → update → create → reorder → refetch.
- Fees (`getEventFeePercents`, the `CardRegion` card) are read-only.

**Promo codes:**
- Up to 50.
- Code ≤32 characters, `[A-Z0-9-_]`, discount 5–100% in steps of 5.
- Each action saves immediately: `getEventPromoCodes`, `createEventPromoCodes`, `updateEventPromoCode` (diff), `deleteEventPromoCode`.

**Stripe wall:** `getOnboardingStatus` → wallet.

**iOS:** `Core/EventView/View/Tickets/*` (`EditEventTicketsView`, `EventTicketsView`, `CreateEventPromoCodesView`, `EventPromoCodeEditorView`), `EventTicketLimits`.

### 5.6 · Create club · `create-club`

**Fields:**
- Title 5–70, description, photos, location, interests.
- Access: Public by default, ask to join.
- Permissions: who can create events, who can write in chat, sharing.
- Membership tiers.

**Tier editor (`CreateMembershipTierView`):**
- Up to 30 tiers; name ≤40 characters.
- Paid or Free, fixed after creation. Paid: €1 to under €2000 per month, with fees from `getClubTierFeePercents`. Free: "Members Can Pick".
- 9 colours or none.
- At least one benefit, each with an emoji picker (24 recents).
- Paid-event discount 10–100% in steps of 5.
- Paid tiers need Stripe ready.

**Create:**
1. `createClub`.
2. If there are tiers: `toggleClubPaid`, then `createClubTiers`.
3. `getClubById`.

A stage loader shows "Creating club" → "Setting up tiers".

**iOS:** `Core/CreateClub/*`, `Components/EmojiPicker/*`.

### 5.7 · Edit event · `edit-event`

`/event/[id]/edit`, reusing 5.4:
- the club is locked once attached; only a club admin edits tiers
- max participants ≥ the current count and ≥2
- tickets and promo codes (5.5) while not ended
- Save (`patchPost`) only when something changed

**iOS:** `EditEventView/*`, `EditEventViewModel.swift`.

### 5.8 · Edit club · `edit-club`

`/club/[id]/edit`:
- fields as 5.6
- membership tiers editing: the first tier turns paid on, `updateClubTier` diffs and reorders, deleting the last tier turns paid off
- delete club (`delete`)
- Save with `patchClub`

**iOS:** `Core/Club/View/Settings/EditClub*`.

### 5.9 · Create drafts · `create-drafts`

- One draft per type (event, club): fields plus up to 6 images, stored in IndexedDB (the images are blobs, too big for localStorage).
- X with changes asks "Save as Draft" or "Erase All". Opening Create with a draft restores it.
- Drafts are cleared on sign-out.
- **iOS:** `Components/CreateEventClubWrapper/ViewModel/CreateDraftStore.swift`.

---

## Stage 6 · Friends and notifications

### 6.1 · Friends · `friends`

- **`/user/[id]/friends`:**
  - All, plus Mutual on other people's lists.
  - Search (`searchFriends`).
  - Remove friend on your own list.
- **`/profile/friend-requests`:** `getAllFriendRequestsForUser`, Accept or Deny (`acceptOrDenyFriendRequest`).
- **iOS:** `FriendsListView`, `FriendsRequestsView`, `ProfileViewModel`.

### 6.2 · Notifications · `notifications`

- **`/notifications`:** `getUserNotifications`, page 30.
  - Opening it calls `markAllNotificationsAsRead` and zeroes the badge.
  - Unread rows get a dot and a tint.
  - Empty state: 🔔 "You're all caught up!…".

- **Rows by type:**

  | Row | Opens |
  |---|---|
  | accepted join request (event or club) | the event or club |
  | received join request | the requests list |
  | friend request | the requests page |
  | friend accepted | the profile |
  | event started | the event |
  | user joined an event or club | the event or club |
  | event created in a club | the event |
  | tier price changed | the price change page |
  | review an ended event | the review flow |

  Each row re-fetches its target before navigating.

- **Badge:** `getUnreadNotificationsCount`, polled every 60 s and on focus until 7.1 makes it live.
- **iOS:** `Core/NotificationView/*`, `WebSocketManager` notification handling.

---

## Stage 7 · Chat

### 7.1 · Realtime · `realtime`

ARCHITECTURE §9. In short:
- Add `@stomp/stompjs` (approved).
- `/api/realtime/token`; the 11 subscriptions; sends on `/app/chat`; echo and 15 s failure.
- Reconnect, then catch up with after-timestamp endpoints.
- Unread messages count (rooms) and notifications count live.
- Online and offline status (`changeUserStatus`) on visibility changes, as iOS does.
- **Before coding,** spike the connection against dev with a browser Origin (B2).
- Add `wss://api.togeda.net` (and the dev socket for local QA) to `connect-src` in `src/lib/http/csp.ts`.
- **iOS:** `Managers/WebSocketManager.swift`, `android-handoff/chat-reliability/`.

### 7.2 · Inbox · `inbox`

- **`/messages`:** `findChatRoomsForUser`, page 30.
- **Rows:** avatar by type; time, blue when unread; dot; muted bell; preview text per type ("Unsent", "Sent Club", "Sent N images", "Sent Post", the poll question).
- **Row ⋯ menu** (the web form of swipe actions):
  - Mute and Unmute
  - Archive (FRIENDS, not PENDING)
  - Delete (FRIENDS: "Delete chat?" with Delete, Archive or Cancel)
  - Leave (not FRIENDS, not the owner)

  Optimistic, restored on failure with iOS's copy; a 404 keeps the row gone.
- `/messages/archived`. An archived chat returns when a new message arrives.
- Search (`searchChatRooms`, 1 s); empty state.
- Desktop: two panes.
- **iOS:** `Core/MessengerView/View/InboxView.swift`, `ChatViewModel`.

### 7.3 · Chat room · `chat-room`

- **Loading:** `findChatMessagesGroup` (30), older pages near the top. A virtualized list keeps its scroll position.
- **Layout rules:**
  - Date separators on a new day or a gap of 1 hour or more.
  - Messages group when from the same sender less than 5 minutes apart; polls never group.
  - A "N new" button.
- **Sending:**
  - Text is split into 2,500-character chunks; newline runs are capped at 3.
  - Reply.
  - Footers: "Sent", "Sending", "Not delivered · Tap to retry".
- **Message actions** (a context menu on right-click or long-press, plus a hover toolbar on desktop):
  - Like (double-click also), with the likes sheet (`getMessageLikes`, 30)
  - Reply, Copy
  - Edit, own messages within 5 minutes (`editMessage`)
  - Unsend (`unsendMsg`)
  - Report message (→ 2.5, then offers "Block {name}")
- **Lock banners:** removed, non-friend, host-only, admin-only.
- **Rejoin** for non-members (`rejoinChatRoom`); a banned user gets no Rejoin.
- `addToActiveUsers` and `removeFromActiveUsers` on open, close and visibility.
- **Drafts:** per chat in localStorage, 0.5 s debounce, purged after a month.
- **Rendering:** `LinkGuard` on links; emoji-only messages enlarged; "Edited"; the "Unsent Message" pill.
- **iOS:** `ChatView.swift`, `ChatMessageList`, `ChatMessageCell`, `MessageInputView`, `LikeMessage.swift`, `CoreData/DraftManager.swift`.

### 7.4 · Chat images · `chat-images`

- Pick up to 7, in order, into a tray of removable thumbnails ("n/7").
- Upload in parallel, then send: one image is a single IMAGE message; several are an album with `images[]`.
- A failed album retries only the images that failed.
- Album mosaic 250 px, in rows of 2 or 3.
- Match the echo to the local message by its images (`mergeIncoming`).
- Viewer over all the chat's images.
- Port `ChatImageSendTests`.
- **iOS:** `ChatImageAlbum.swift`, iOS memory "chat image albums".

### 7.5 · Chat pins · `chat-pins`

- At most 3. At the limit a "Pin limit reached" dialog lets you replace one.
- **Banner:** shows one pin, cycles on tap and jumps to it. Jumping to an unloaded message pages older history until it's found.
- **Sheet:** every pin.
- Optimistic with rollback.
- Who can pin: anyone in FRIENDS chats; the GROUP owner; the POST host or co-host; CLUB admins.
- **Endpoints:** `getPinnedMessages`, `pinMessage`, `unpinMessage`.

### 7.6 · Chat polls · `chat-polls`

- **Create:** question ≤300 characters, 2–10 options of ≤100, duplicates rejected, multiple-choice toggle.
- **Edit:** the creator, while open, with no renames.
- **Vote:** a single choice votes on tap; multiple choice collects, then Vote. `[]` retracts. One vote in flight per poll. Voting bumps the poll to the bottom.
- **Close:** with confirmation, by the creator or a chat admin.
- **Voters:** page 20.
- A 503 means "Polls aren't available yet."
- **Endpoints:** `createPoll`, `editPoll`, `votePoll`, `closePoll`, `getPollOptionVoters`.

### 7.7 · Chat share · `chat-share`

- The `ShareSheet` gains "Share to chats" (`findAllChatRoomsForUser`, `searchChatRooms` → `sharePost`/`shareClub`). An answer can be "Needs approval".
- **Share requests:**
  - The sender sees "Waiting for approval" and can withdraw it (`unsendMsg`).
  - Approvers see Approve or Decline, plus the Review banner and sheet (`resolveShareRequest`). A 409, 404 or 403 means it's gone.
- The welcome sheet's share uses this too.
- **iOS:** `Core/MessengerView/View/ShareRequests/*`, `Components/SharePost/ShareView.swift`.

### 7.8 · Group chats · `group-chats`

- **New message:** friends (`getFriends`, 15) → open their chat.
- **New group:** pick at least 2 friends (search `searchFriends`), with an optional photo and title → `createChatForGroup`.
- **`/messages/[id]/info`:** add friends (`addFriendToChatRoomParticipants`), mute, leave (the owner only when alone), participants (30, with an Owner tag; the owner can kick with `removeFromChatRoomParticipants`).
- **`/edit`:** photo and title (`patchGroupChatRoom`).
- **iOS:** `NewMessageView`, `NewGroupChat*`, `GroupSettingsView`, `EditGroupView`, `ChatParticipantsView`.

---

## Stage 8 · Launch readiness

### 8.1 · Web push · `web-push`

- A service worker and a VAPID subscription.
- The permission prompt follows a user action and the iOS `NotificationBanner` copy (7-day snooze).
- Clicking a push opens its `link` in the app.
- Needs B3, and the PWA manifest (on iPhone, push only works after Add to Home Screen).

### 8.2 · Observability · `observability`

Decide with the user, then add error monitoring (Sentry was proposed): client and server errors, API breadcrumbs as iOS logs them (method, spec path, status), the user id only, and no message content.

### 8.3 · Rate-limit store · `rate-limit-store`

If production runs more than one instance, back the limiter's store with Redis (Railway or Upstash).

### 8.4 · End-to-end smoke tests · `e2e-smoke`

Decide with the user, then add a Playwright suite at phone and desktop widths:
- sign in
- feed
- open an event
- free join
- open chat and send
- create an event (dev backend)

### 8.5 · Quality pass · `quality-pass`

- Lighthouse budgets (LCP < 2.5 s on 4G for the feed and event page).
- An axe and keyboard pass on every route.
- Image sizes; bundle analysis (Stripe, Maps and STOMP load only where used).
- Metadata and OG images.
- The sitemap: 0.8 lists only the home page, since the backend has no list of public events and clubs. Decide whether to add them (a backend list that leaves private ones out).

### 8.6 · Launch · `launch`

- Merge `develop` in one last time.
- PR `feature/web-app` → `develop` → `master`.
- Check that every old link (`/event?id=`, `/club?id=`, `/in-app/*`) lands on the right page.
- Watch errors and rate limits for the first days.

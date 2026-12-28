# app-preview

The Togeda web app on Next.js 15 (App Router). Today it has the public event and club pages, plus the sign-in, join and payment flows.

On branch `feature/web-app` it is becoming the whole iOS app for phone browsers and desktops. The plan lives in `docs/web-app/`:
- `ARCHITECTURE.md`: the decisions, folders, data flow, security, design system and shared building blocks.
- `ROADMAP.md`: every iOS feature as staged tickets.
- `START-HERE.md`: for a developer new to the project: setup, what to ask the owner for, the Stage 1 order, and the traps.

**Status (2026-12-28): Stages 0–4 are built, each on its own integration branch, and none is merged
into `feature/web-app` yet — that is the owner's call.** The branches are `web/stage-1-integration`,
`web/stage-2-integration`, `web/stage-3-integration` and `web/stage-4-integration`. **Stage 2 and
Stage 3 are deliberately separate and share nothing but Stage 1**; Stage 4 is built on Stage 3, so
anything of Stage 2's — the feed, search, the map, the Report sheet — is deferred there, not missing
by mistake. `docs/web-app/QA-FINDINGS.md` § 22.2 lists the shared files where combining Stage 2 and
Stage 3 would silently delete working behaviour; read it before that merge. What each ticket left:
- **0.1**: the code is in the target layout (`features/`, `components/`, `lib/`, `hooks/`), and a test plus ESLint enforce it.
- **0.2**:
  - the session is in httpOnly cookies, refreshed by `src/middleware.ts`, which also refuses cross-site `/api` writes;
  - the browser knows only who is signed in (`useSession()`), and `<domain>Api` calls take no token.
- **0.3**:
  - every `/api` route is built with `defineRoute` (`src/lib/http/defineRoute.ts`), and a test enforces it;
  - the routes are grouped by domain (`/api/events/[eventId]/join`, `/api/clubs/[clubId]/subscription`, `/api/users/me`);
  - every route has a rate limit, counted per person when signed in.
- **0.4**:
  - every page and `/api` answer carries a nonce CSP (`src/lib/http/csp.ts`, set by the middleware) and the fixed security headers (`next.config.js`);
  - the CORS headers are gone: `/api` is same-origin only.
- **0.6**:
  - colours come from role tokens in `src/styles/globals.css` (`bg-canvas`, `bg-fill`, `border-hairline`, `text-fg-muted`, `bg-primary`, …), and pages look exactly as before;
  - `src/test/design-system.test.ts` fails on a raw `stone-*`, `white` or `black` class and on an `<svg>` outside `Icon`, `BrandIcon` and `Spinner`;
  - `Card`, `Section`, `Tag`, `Divider`, `NoticeList`, `SuccessCheck`, `BrandIcon` and `states/NotFound` replace the copies.
- **0.5**:
  - TanStack Query: `src/lib/query/` (the client and its defaults, keys, read options, the server prefetch); one cache per tab, emptied whenever the signed-in person changes;
  - the event and club pages read a signed-in visitor's status on the server, so the Join button is right at first paint;
  - `usePagedList` (iOS `PagedListViewModel`, its tests ported) and `usePageStack` (both join sheets) are in `src/hooks/`;
  - the two join sheets are split into a shared flow hook, action hooks and a page switch.
- **0.7**:
  - the route groups `(main)` (the app shell), `(focus)` (full-screen tasks) and `(auth)` (no pages until 1.1);
  - `src/components/layout/`: the phone tab bar, the rail that widens into the sidebar at 1024 px, `TopBar`, `PageContainer`, the Get-the-app banner (closed for 30 days by a cookie); signed-out visitors get a slim bar instead of the navigation, and the iOS welcome page at `/`;
  - `Avatar` and `Menu` (the Create menu) in `components/ui`; the manifest and icons;
  - the destinations later tickets build are "coming to the web" pages; Log out is on `/settings`, as on iOS.
- **0.8**:
  - the event and club pages are at path URLs, `/event/[eventId]` and `/club/[clubId]`, inside the shell; the legacy `/event?id=` and `/club?id=` redirect there for good, without the old `id` (`legacyRedirect`, run by `src/middleware.ts`);
  - share links `/in-app/event?id=`, `/in-app/club?id=` and the two tier links render the same page at that address (`next.config.js` `rewrites()`), and only there does `AppRedirect` try the installed app;
  - `shareUrl(kind, id)` in `src/lib/links/urls.ts` gives every share link, and `eventPath`/`clubPath` every internal link and payment return;
  - event and club pages have link previews and a canonical path URL (private ones are noindex); `robots.ts`, `sitemap.ts` (the home page only);
  - `error.tsx` per group ("We hit a snag", retrying by itself), the offline cover, and 404s inside the shell.
- **0.9**: `getAppConfig()` (`src/lib/config/`, server-only) gives the off-platform link list and the device-blocking switch from `/app/config`, cached 5 minutes, with iOS's bundled list as the fallback.

Stage 1 is under way. What each ticket left:
- **1.4**:
  - city and place lookups run on our server, never in the browser: `GET /api/places/suggest`, `/resolve` and `/reverse` call Google Places (New) and Geocoding with `GOOGLE_MAPS_SERVER_KEY` (server-only, optional; without it the routes answer 503 `PLACES_UNAVAILABLE`). This reversed the 3 December decision that put the calls in the browser, where a `NEXT_PUBLIC_` key was ours to pay for and anyone's to use;
  - `PlaceSearch` (`src/features/places/`) is the shared field: cities or places mode, a 300 ms debounce, newest-answer-wins, a 20-answer memory, one Google session token per pick, and a keyboard-driven listbox. The register screen's City field is its only consumer until 2.2;
  - a picked city is sent as iOS sends it: `name` = "City, Country" and no `address` (`toBaseLocation`, `logic/place.ts`);
  - the CSP lost `maps.googleapis.com` and `nominatim.openstreetmap.org`; the browser now calls only our own origin for places. 2.7 adds Google's hosts back for the map itself;
  - the register screen no longer asks for the browser's position as it opens.

Rules marked **(from 0.x)** apply once that ticket lands. Each Stage 0 ticket updates this file.

**Stage 1 so far:**
- **1.1** (`web/1.1-auth-pages`):
  - sign-in is four real pages — `/login`, `/register`, `/verify`, `/forgot-password` — in the `(auth)` group, all `noindex`, each sending a signed-in visitor to `safeReturnTo(returnTo)`;
  - nothing but `returnTo` goes in a URL: the email and password travel in memory, in `AuthFlowProvider` mounted in the `(auth)` **layout**, and a cold-opened `/verify` says so instead of showing a form that cannot work;
  - `AuthDialog` signs people in **over** the page for the three join call sites, so the pending action still resumes; a brand-new account finishes its profile first (`useHasProfile`);
  - `AuthModal`'s four auth screens are gone; what is left is `ProfileSetupModal`, the About-you step, which **1.5 deletes** when `/onboarding` arrives;
  - every auth route answers Togeda's own copy chosen by Cognito's error **code** (`features/auth/logic/cognito-errors.ts`); Cognito's own message text never reaches a person. The single exception is a *disabled* account, where only the message tells it from a wrong password — commented, and it degrades to "Incorrect email or password";
  - 1.1 is **not** blocked on B7: the web stays on Cognito-direct sign-in, so the backend's ban check does not run there (ARCHITECTURE §4; 1.6 shows the blocked state);
  - the password rules are one copy in `src/lib/validation/password.ts`, with iOS's exact 30-character class, shared by the forms and the routes' zod schemas;
  - the email-updates choice lives in an httpOnly cookie for 24 hours, written by `/api/auth/verify` after the sign-in succeeds and read back by `/api/users/me/profile` only for that account, which then deletes it. Never localStorage, never a body field;
  - forgot password is one route pair: the two prechecks on the backend, `ForgotPassword`/`ConfirmForgotPassword` straight to Cognito (the backend's version puts the new password in a query string), 3/min per IP on the check;
  - new primitives: `Field` and `Tabs`, plus `buttonClasses()` and `Button`'s `softDisabled`. `TextArea` moved to 1.6; 1.5 built `Checkbox` where `Switch` was expected.
- **1.5** (`web/1.5-onboarding`):
  - `/onboarding` is the eight steps a new account answers before it can use the app: one `(focus)` route, eight step components, the step pushed to the address so Back walks them. The answers live only in memory, so a reload starts again at step 1, and each step opens on its own first control;
  - the gate has two halves, both from `hasBasicInfo`: `(main)/layout.tsx` on the server (`features/onboarding/server/profile-status.ts`, which **fails open** — a backend that cannot answer must not lock anyone out) and `AccountChecks` in the browser. The middleware gained `SIGNED_IN_PATHS` and now sets `x-pathname`, because a layout is not told which page it is wrapping;
  - the two catalogues live in `src/lib/catalog/` (129 interests, each with the `category` the backend stores; 152 occupations) and the shared field rules in `src/lib/validation/profile.ts` — both in `lib/`, because the route's zod schema shares them with the forms. The old name and birth-date rules in `features/auth/logic/validation.ts` are gone, two bugs with them;
  - Apple's name reaches step 1 in an httpOnly cookie. `features/auth/logic/apple-name.ts` and `features/auth/server/apple-name.ts` are **ticket 1.2's files, written here** because 1.2 is blocked on B1: 1.2 writes the cookie on a first Apple sign-in, `/onboarding` reads it and `/api/users/me/profile` clears it. **1.2 must use these two files, not write a second copy**;
  - a join that was interrupted by sign-up resumes: `src/hooks/usePendingJoin.ts` writes `?join=1` and `returnTo` brings it back, so the sheet re-opens. It carries only "open the sheet" — the person still confirms — and the club's one-tap free join is deliberately left out;
  - `ProfileSetupModal` is gone, and with it the last of `AuthModal`;
  - still unsent: `deviceType`, until **B4** adds `WEB` to the spec's enum.
- **1.6** (`claude/1-6-account-block`):
  - an account block ends at `/blocked`: the case card (case number, blocked-until, email, the moderator's reason behind "Show more"), the appeal form, and the two five-minute countdowns, all ported from `BlockedDeviceView.swift`;
  - detection already existed (`isAccountBlocked`, `routeError`); 1.6 adds what happens next. `routeError` now writes the `togeda_block` cookie and clears the session the moment a route meets `ACCOUNT_BANNED`/`DEVICE_BLOCKED` with a `caseId`, and the browser's `call()` fires `ACCOUNT_BLOCKED_EVENT` so `BlockGate` navigates;
  - **the case id never goes in a URL.** It rides in `togeda_block`, an httpOnly cookie (`src/lib/auth/block-case.ts`), and so do the name, email and user id the appeal claims — captured by `/api/users/me` and the sign-in routes *before* a ban, because `BlockCaseStatusDto` carries none of them. Nobody can read a stranger's case or appeal as somebody else;
  - **soft lock** (owner, 2026-12-08): the four sign-in pages bounce to `/blocked`; public event and club pages and `/` stay reachable, as for any signed-out visitor;
  - the only way off the page is the backend reporting the case `active` — a failed read, a 404 or a 429 all keep the person there, as on iOS;
  - B6 (device blocking on the web) blocks none of this: both backend operations are public and on prod. B6 would only add *enforcement*, and `ios-port/account-block/B6-BACKEND-TICKET.md` says so;
  - new primitive: `TextArea` (`Field`'s multi-line sibling, with an `n / max` counter). `formatDateAndTime` joins `lib/format/dates`.
  - new primitives: `Field` and `Tabs`, plus `buttonClasses()` and `Button`'s `softDisabled`. `Switch` moved to 1.5 and `TextArea` to 1.6.
- **1.7** (`claude/1-7-my-profile-b811f9`), your own profile at `/profile`:
  - the screen is `features/profile/components/MyProfile.tsx`: five reads that each draw as they land, the way iOS fills the page. `me` failing shows the page's error state; a failed strip says so with a Try again, and never falls through to "No events", which would read as lost data; the badge chips and task card are absent on failure, as iOS leaves them;
  - **every page in `(main)` that shows a person their own data turns a signed-out visitor away itself** — the layout only swaps the navigation for a slim bar. `requireSession(path)` (`src/lib/auth/session.ts`) is that guard; 1.10 found the gap on `/settings`;
  - its data comes from four grouped routes, `/api/users/me/{stats,badges,events,clubs}`. **No route takes a user id** — every one reads `user.sub` — so none can be pointed at someone else, and the event and club rows are cut down to `EventCardData` / `ClubCardData` on the server, leaving other people's details, descriptions and exact coordinates behind;
  - ported rules live in `features/profile/logic/`: `badge-task` (iOS's six `BadgeTaskSelectionTests` cases, verbatim), `about`, `socials`, `cards`;
  - new shared blocks: `EventCard` and `ClubCard` (`features/feed/components/`, the compact photo card both the profile and the feed use), `ShareSheet` (`features/sharing/`), `ExpandableText` (`components/entity/`), `tagClasses()` on `Tag`, and `ImageGallery`'s `aspect` prop. `dateAndTime` moved down to `lib/format/dates.ts`, where both the join sheets and the cards reach it;
  - six destinations now exist as "coming to the web" stubs: `/profile/edit`, `/settings/wallet`, `/user/[userId]/{events,clubs,friends,reviews}`;
  - nothing on the page writes: every control is a link, a photo viewer, a sheet or a clipboard copy;
  - `Menu` hands focus back to its button before an action runs, so a dialog the action opens has
    somewhere to return it (the gear's Share is the first such row).
- **1.10** (`claude/1-10-settings`):
  - the `/settings` menu and its pages — `password`, `privacy`, `blocked`, `saved`, `wallet`, `memberships` in `(main)`, `delete-account` in `(focus)`; iOS's labels, groups and copy, no ADMINISTRATOR section;
  - **every settings page calls `requireSettingsSession()` first** (`features/settings/server/me.ts`). The `(main)` layout only swaps the navigation for a slim bar, so until 1.10 nothing in that group turned a signed-out visitor away; a page that shows a person's own data must say so itself;
  - **Change Password never touches the backend.** `POST /users/changePassword` takes `prevPassword` and `newPassword` as **URL query parameters**, so every call writes both into the backend's access logs. `/api/users/me/password` calls Cognito's `ChangePassword` with the session's access token instead (`cognitoChangePassword`), and maps its error **codes** to our copy (`changePasswordRefusal`). This is the **second** place the web routes around that same problem; `cognitoConfirmForgotPassword` (1.1) is the first. A future ticket that needs a password endpoint should check for the query string before using it;
  - Privacy is **two radio groups and a Save**, not toggles (iOS `UserPrivacyView`), so `Switch` still has no caller; the web shows the failure that iOS throws away with `try?`;
  - Delete Account: the typed `"<FirstName> Delete"` phrase (exact, case-sensitive), the `hasPaidPosts` block on submit, and the composed support block iOS sends as feedback. The route's order is confirm → paid check → best-effort feedback → `deleteUser` → clear the cookies. Unlike iOS, a failed feedback call no longer aborts the deletion;
  - `usePagedList` gained `loadFailed`, so a failed first page is no longer drawn as an empty list — 2.1's feeds need the same;
  - `formatCardDate` in `lib/format/dates.ts`; `EmptyState`'s `message` is now optional; `APP_VERSION` in `lib/config/version.ts` (from `package.json`);
  - `defineRoute` now hands an `auth: "user"` handler the session's `accessToken`, for the one route that needs it.

**Stage 2 so far:**
- **2.1** (`claude/2-1-feed`), the home feed:
  - `/` signed in is the three feeds — Events (Newest `NEARBY_NEWEST` / Trending `TRENDING`), Clubs (`CREATED_AT`) and Friends (the friends' activity) — in `features/feed/`, with a right rail of the viewer's next three events at ≥ 1280 px;
  - **a feed asks for the next page from two places**: the row seven from the end, which is iOS's rule, and the end of the list, because a jump to the bottom can take that row from below the window to above it without it ever being seen. Both are in `components/lists/InfiniteList.tsx`, the paged list every later list reuses. Its ref callbacks are made once: a ref that changes identity each render reattaches the observer, and each reattach asks for another page, forever;
  - **de-duplication across pages** is iOS's (`PostsViewModel.swift:207-211`): `pagedListState` drops a row the list already holds and reports `duplicatePage` when a whole page was duplicates, and the feed then loads the next page at once — at most three times in a row, so a backend that repeats a page cannot spin;
  - **the backend sends an explicit `null`** where the spec marks a field optional (`maximumPeople`, `fromDate`, `toDate`, `description`, `toPayment`, …): four of five test events have `"maximumPeople": null`. Every shaping goes through `given()` (`features/feed/logic/dto.ts`), which checks both. 1.7's `toEventCard` checked only `undefined` and drew "3/null" on the profile strips; 2.1 fixed it there too;
  - **the exact place is only for people who may see it**: `/api/events` sends `coords` only when iOS would show the map (`directionsAllowed`), so an ask-to-join event the viewer has not joined has no coordinates in the page at all, and its Directions button is disabled with the reason in its label;
  - the four new routes (`/api/events`, `/api/clubs`, `/api/users/me/activity`, `/api/events/[eventId]/save`) take no user id — the session's own `username` is used — and every row is cut down to the feed's own DTOs before it leaves the server;
  - a change made in one feed is written into the other lists that hold the same row (`features/feed/hooks/cache.ts`), so joining, saving or leaving from a card never needs a reload;
  - the feed is centred on the city in the viewer's profile until **2.2** gives them a picker; there is no "near me" and no browser geolocation on this page;
  - the ⋯ menu has Share (2.4's `ShareSheet`) and the owner's rows; **Report is deliberately absent until 2.5**;
  - `RoleSeal` moved to `components/ui/`, `directionsUrl` to `lib/links/maps.ts`, and `Icon` gained a `filled` variant;
  - **still open:** the feed has had no QA against the real backend signed in (there is no test account) — it was driven against a stand-in backend replaying captured prod DTOs.
- **2.7** (`claude/2-7-map`), the Map tab at `/map`:
  - the screen is `features/map/components/MapScreen.tsx`: a full-bleed Google map (`MapCanvas`, loaded with `next/dynamic`, `ssr: false`), clustered pins carrying an event's photo and title, the preview carousel over it on phones and `VisibleEventsList` beside it from 1024 px, Refresh and Locate, and `PlaceSearch` in the top bar;
  - **the data layer is iOS's, ported whole** (`MapTileCache.swift`, `MapViewModel.swift`): a world grid of even zoom buckets 4–14 (`logic/tiles.ts`), three-minute tile freshness, complete-ancestor skipping, page resume for an interrupted tile, eviction of the least-recently-visible off-screen tile past 400 events (`logic/tile-cache.ts`), and a 600 ms settle debounce so a pinch-and-pan burst fetches the final camera only (`hooks/useMapEvents.ts`). **It is not a query**: it lives in the hook, not in TanStack Query, because a tile is a region's page, not a key's value (`features/map/README.md`);
  - iOS has no tests for any of it, so the rules are covered by 48 Vitest cases derived from the source;
  - `GET /api/map/events` (signed in, 90/min) wraps `findPostsInVisibleRegion` and sends the preview's own fields and nothing else. It **rounds an ask-to-join event's pin to about 110 m and withholds its address** from anyone who has not joined — stricter than iOS, which pins the exact spot and only hides it in the UI;
  - **Google's hosts are back in the CSP** (`lib/http/csp.ts`), each with a comment naming what loads it; the browser still reaches no geocoding service, because place lookups go through our own `/api/places` (ticket 1.4);
  - `NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID` is **optional**: with it the map gets the dark style and advanced (photo) markers, without it Google's default styling and plain pins. One conditional, not a second screen;
  - **a refused key lands on the map's own error state** (`window.gm_authFailure` → `MapsStatus "failed"`), not on Google's grey panel inside our dark page;
  - the opening camera is `startingView(feedCity, profileCity)`: **2.2's feed city first** when it exists, then the profile city, then the world. Nothing here writes a feed-location store, and geolocation is asked for only when Locate is pressed;
  - adapted for the web, each in the spec: the desktop list instead of the carousel, a Close button instead of the dismiss swipe, a retry pill where iOS fails silently, no marker spring;
  - `weekdayName` joins `lib/format/dates`; `Icon` gained `viewfinder-circle`.
**Stage 3 so far:**
- **3.1** (`claude/3-1-event-page-b08b3e`), the event page at full parity:
  - `/event/[eventId]` reads five things at once (`getEventPage`): the post, its first 20 participants, the club when there is one, the mutual-friends count and the waiting count (join requests when the event asks to join, else the waitlist). The post itself is read first and on its own, `cache()`d, so the link preview and the page share one answer and an unknown id still answers a real **404** — a page that has begun streaming can only show the state, never send the status. The other four land behind `EventPageSkeleton`;
  - **the venue never travels to someone who is not in.** `showsExactVenue` (iOS `AllEventTabsView`) decides; when it says no, the page sends no coordinates and no address at all, and the Location section reads "The location will be revealed upon joining.", as on iOS. The club page keeps its map but now sends `mapPoint(loc, !club.askToJoin)`, so a non-member of an ask-to-join club gets a point rounded to 2 dp (~1.1 km) instead of the venue. `LocationMap` is a plain server component again: `{lat, lon, exact}`, no session read of its own;
  - the info rows are one component (`EventInfoRows`) over pure rules in `features/events/logic/rows.ts`: club card with its allowed tiers, date ("Any Day", a relative day, a span), location with directions, participants with count/max + mutuals + "N Waiting", check-in and its **location-off** variant (`EventCheckInRow` asks `navigator.permissions` and never prompts), access, and price — "Free", "Paid" with iOS's own `€ 20.00 per person`, or a range. `formatPriceRange` now lets a range win over "Free", so a ticket from €0 reads "€0 – €25", as iOS's `eventPriceLabel` does;
  - the **off-platform link guard** is ported whole into `features/links/`: `logic/off-platform.ts` (iOS's `OffPlatformLinkDetection`, 95 cases), `logic/description.ts` (the description's segments, markdown links collapsed to their label and judged by their target, `http`/`https`/`mailto` only), `server/guarded-text.ts` (the rules stay on the server) and the sheet. A flagged link is amber with iOS's ⚠︎ and opens the warning, then a confirm question **over** it;
  - the top bar carries the chat pill ("Go To Chat"/"Create Chat", which open the app until Stage 7), the owner's Edit (`/event/[eventId]/edit`, a 5.7 stub) or Recreate, and the menu: Share and, for a signed-in visitor who is neither the owner nor in, Hide (`POST /api/events/[eventId]/hide`) with iOS's "Hidden Event!" cover and its Undo. **Report is left to 2.5**, which owns that sheet;
  - new shared pieces: `InfoRow` (`components/entity`), `mapPoint` (`lib/geo/coarse.ts`), `ExpandableText`'s `children`. `EventDetailCard`, `EventParticipantsCard` and `EventDateFormatter` are gone, orphaned by this change;
  - the participants row links to `/event/[eventId]/participants`, which **3.3** builds.

**Stage 4 · Clubs** (`web/stage-4-integration`, built on Stage 3):
- **4.1** (`claude/4-1-club-page-24621c`), the club page at signed-in parity:
  - `/club/[clubId]` reads the club **once, as the viewer**, `cache()`d, so the link preview and the page share one answer and an unknown id still answers a real **404** before anything streams. Four reads then land behind `ClubPageSkeleton` — members (30), the mutual-friends count, the club's own events (15) and the tiers — each degrading alone: members fall back to `previewMembers`, a failed mutual count drops the suffix rather than claiming "(0 Mutuals)", a failed events read hides the section. This replaced a service-account read plus a separate status read, two `getClubById` calls for one page;
  - because the page now knows the viewer, **`showsExactVenue` does the half 3.1 could not**: a non-member of an ask-to-join club gets the 2 dp point and "The exact location will be revealed upon joining.", where iOS's `ClubView` hands the venue to anyone. **Stricter than iOS, on purpose**, and proven on a production build — `next dev`'s RSC payload carries every server-component prop and always reads as a leak;
  - the rules are pure TS in `features/clubs/logic/rows.ts` with 27 Vitest cases; `toClubStatus` moved down to `features/club-membership/logic/status.ts`, so the status route and the page map a club the same way. Two operations wrapped, both on prod: `getClubPosts`, `getMutualFriendsInClub`. No new `/api` route;
  - deferred with the reason in place: **Report** is 2.5's, on the Stage 2 branch; Create event is 5.4's and Edit 5.8's. The chat pill opens the app until Stage 7, and **`createChatForClub` is deliberately not called** — it would create a chat room with nowhere to show it.
- **4.2** (`claude/4-2-club-people-27851b`), the club's people:
  - `/club/[clubId]/members` is iOS's `ClubMembersListView`: All · Mutual · No-Tier (admins of tiered clubs), a search that replaces both tabs, the Join Requests and Banned entry rows, and a ⋯ menu per row — Make/Remove an Admin and Change Tier for the owner, Remove for any admin, with iOS's dialog and its auto-refund sentence. `/club/[clubId]/requests` is Confirm and Delete over `joinRequest`;
  - **every membership write is gated on our side**, in `features/clubs/server/member-gate.ts`: one read of the club as the viewer, then owner-only for the admin role and the tier, admin-only for Remove, and **404 rather than 403** so a stranger guessing ids learns nothing. Stricter than iOS's menu in two places a crafted request could otherwise reach: the **owner can never be removed or demoted**, and **only a free tier of this club can be assigned**;
  - **all five writes answer `SuccessDto` and all five routes forward the flag** rather than the literal `{ success: true }` (QA-FINDINGS § 22.1, § 23);
  - both iOS page titles are copy-paste slips from the event screens; the web says **Members** and **Join Requests**. Every other string is iOS's;
  - new shared primitive: `components/lists/RequestRow` — iOS has one `UserRequestComponent` for both screens, so the web has one row and two thin wrappers. `daysLeftLabel` moved down to `lib/format/dates.ts`.
- **4.3** (`claude/4-3-club-membership-8cd057`):
  - the club-membership **delta half had no delta**: the newest iOS commit touching the five tier views predates the web port by 25 days, so the half became a line-by-line audit (103 user-facing strings, 16 commit messages). It found one thing: `TiersStep`'s **Fix Payment** threw away the page stack and the journey where iOS opens the manager *over* the tiers page and returns to it, so a members-only event join could not carry on once the card was settled;
  - **`/settings/memberships`** replaces 1.10's stub: `getMySubscriptions`, 30 a page, through a route that **takes no user id** and cuts the answer to the ten fields the row draws — the credit balance and the tier id stay on the server;
  - `membershipStatus()` is iOS's `MembershipRowView.statusInfo`: **ending beats a scheduled switch beats the status**, a missing date falling through rather than naming one, formatted `d MMM` as the row does;
  - `SwitchTimingView` stays unported, as the immediate-switch decision requires; the slice still handles a switch the **backend** schedules.
- **4.4** (`claude/4-4-club-events-d2fa0e`): `/club/[clubId]/events` lists the club's own events — `getClubPosts`, 15 a page through `usePagedList`, drawn as `EventCard`s. The page reads the club with 4.1's `getClub` first, so a club the viewer cannot be shown 404s here as it does on the club page, and the rows are cut to `EventCardData` on the server. The states iOS's grid shares with the profile's lists are now one shared shell, `components/lists/CardGrid`, which also gives the profile's two lists the load-on-appear iOS has and the web had dropped.
- **the stage close** merged all four and fixed one thing none of them could fix alone: `PersonRow` replaced the trailing slot with its busy label while an action ran, so the ⋯ button `Menu` had handed focus back to was gone by the time the action finished and focus fell to the page. The row now returns it, for **every** list with a busy state — 3.3's three screens, 3.4's banned list and 3.6's rating rows included.

## Working rules (shared with iOS)

1. **Think before coding.** State your assumptions. When something is unclear or has several readings, ask; don't pick silently. Say so when a simpler way exists, and push back when it's warranted.
2. **Simplicity first.**
   - Write the minimum code the ticket needs: no speculative features, options or error handling for impossible cases.
   - If 200 lines could be 50, rewrite them.
   - The exception is a piece two features need: it becomes a shared building block (see Code below).
3. **Surgical changes.**
   - Touch only what the ticket needs, and match the surrounding style.
   - Mention unrelated dead code instead of deleting it.
   - Remove only what your own change orphaned.
4. **Goal-driven.** Turn the task into checks (tests, `npm run check`, `npm run build`, browser QA) and loop until they pass.
5. **Questions are not a go.** Answer a question without touching code, and start building only on an explicit go. When you ask, write the question in plain, everyday words and keep it short: what the choice changes for a person, what can go wrong, and which option you recommend. The facts stay exact, but file names, line numbers and error codes go in the spec, not in the question.
6. **Run read-only searches without preamble.**
7. **No new dependency without asking.** Already approved: `@tanstack/react-query` (0.5), Google Maps JS with `@googlemaps/markerclusterer` (2.7), `@stomp/stompjs` (7.1).
8. **No developer switches in the UI.** No backend pickers, debug panels or hidden toggles: developer choices go in env vars and npm scripts.
9. **Commits only when asked,** in the repo's style (`git log`).

## The web-app port

- **Behaviour is iOS's; look and flow are the web's.**
  - Port rules, limits, states, copy and edge cases exactly, from the Swift source: `/Users/borislavl/Documents/SwiftUI/TogedaTest3`, read-only.
  - Never copy SwiftUI layout literally.
- **One ticket at a time:**
  1. `/port-from-ios <slug>` on branch `web/<n.m>-<slug>` off `feature/web-app`
  2. a spec in `ios-port/<slug>/`
  3. the user's go
  4. build
  5. `npm run check` and `npm run build`
  6. Chrome QA
  7. a PR into `feature/web-app`, or into the ticket branch it builds on while that one is unmerged
- **Close every stage on one base.** When all of a stage's tickets are done:
  1. Merge every ticket branch into `feature/web-app`, fixing conflicts there.
  2. Run `npm run check`, `npm run build` and a browser smoke test on the result, then push it.
  3. Delete the stage's ticket branches, locally and on GitHub, and their worktrees. Copy each `ios-port/<slug>/` spec into the main checkout first.

  The next stage branches off `feature/web-app` only. `develop` and `master` stay untouched until launch.
- **Launch is one event at full parity.** Merge `develop` into `feature/web-app` whenever `develop` changes.
- **Not on the web:**
  - Togeda staff admin tools: hide every ADMINISTRATOR section.
  - Native-only pieces, and code that is dead in iOS (ROADMAP § Not on the web).
- **Backend tickets** for web needs go in `backend-tickets/<Feature>-Backend-Ticket.md` (gitignored). The open ones are B1–B6 in the ROADMAP.

### Product rules shared with iOS

- **Location is optional.** The feed and map work from a picked city when location is off. Check-in (50 m) and travel mode (500 km) use GPS only, never the city. Ask for geolocation only after a user action. The "Location is off" bubble appears only in the location sheet and on check-in event pages.
- **Join sheets:**
  - Every event or club participation action opens one paging sheet per entity, with a thin progress bar that is hidden on one-page sheets.
  - Paid tiers go tier list → separate review page.
  - Free open clubs join in one tap with no sheet.
  - The waitlist moves people in automatically.
  - After a successful event join, the separate welcome sheet opens.
- **Checkout:** a design change on the multi-ticket pages is mirrored onto the one-page single-ticket checkout.
- **Tier switches are always immediate** on the web.
- **Feed sorts:** events Newest = `NEARBY_NEWEST` (default) and Trending = `TRENDING`; clubs Newest = `CREATED_AT`.
- **Don't re-propose** the notched "ticket stub" card design.
- **Limits and copy** come from the Swift source (`Constants/GeneralData.swift`, the views), not from memory.
- **Registration questions and Badges 2.0** are planned on iOS. Port them only after iOS ships them.

## Architecture

The full version is in `docs/web-app/ARCHITECTURE.md`. In short:

| Where | What goes there |
|---|---|
| `src/app/` | **Routes only.** `page`, `layout`, `loading`, `error`, `not-found` and `route` files. They check access, load data and compose feature components. Route groups: `(main)` app shell, `(focus)` full-screen tasks, `(auth)` sign-in pages, plus `in-app/` and `api/`. |
| `src/features/<slice>/` | One folder per domain, each with a README of its scope: `components/`, `hooks/` (TanStack Query hooks and flow state), `logic/` (pure TS ported from iOS, with tests), `server/` (loaders, `server-only`). |
| `src/components/` | Shared UI: `ui/` primitives, `entity/` (pieces event, club and user pages share), `app-store/` (`StoreModal`, `AppRedirect`), and later `layout/` shell, `lists/`, `states/`. Never imports from `features/`. |
| `src/lib/` | Infrastructure, the bottom layer: `api/` (backend), `app-api/` (the `/api` route contract: clients, types, zod schemas, error readers), `session/` (the client session), `auth/` and `http/` (server-only), `query/` (the QueryClient, keys, read options, prefetch, paging), `format/`, `links/`, `validation/`, and later `config/`, `storage/`. |
| `src/hooks/` | Cross-feature hooks. |

**Import rules:**
- A feature may use other features' `components/`, `hooks/` and `logic/`, never their `server/`. There must be no cycles: move a shared piece down instead.
- `components/`, `hooks/` and `lib/` never import `features/` or `app/`, and `lib/` imports only `lib/`.
- `src/test/architecture.test.ts` (in `npm run check`) and ESLint enforce these rules.
- No barrel `index.ts` files.
- Server-only code starts with `import "server-only"`.

**URLs:**
- Pages: `/event/[eventId]`, `/club/[clubId]`, `/user/[userId]`, `/messages/[chatId]`, …
- Share links always come from `shareUrl()` (`lib/links/urls.ts`) and keep the `https://app.togeda.net/in-app/<kind>?id=` form. The installed app opens those; otherwise the web renders the page in place through a `rewrites()` entry in `next.config.js`. A new shareable page adds its entry there.
- Internal links and return addresses use the path helpers (`eventPath`, `clubPath`), never a hand-built string.
- Legacy `/event?id=` and `/club?id=` redirect permanently, dropping the old `id` (`legacyRedirect` in `lib/links/urls.ts`, run by the middleware).
- A public page exports `generateMetadata` (`lib/links/metadata.ts`: title, description, first photo, canonical path URL, noindex when private).
- Our own routes: `/api/<domain>/[id]/<action>` (`/api/events/[eventId]/cart/fees`, `/api/clubs/[clubId]/tiers/[tierId]/fees`). The signed-in person's own data is under `/api/users/me`. `/api/auth/*` is only for signing in and out: the middleware doesn't refresh the session there.

**Signed-out visitors** see event and club pages and the welcome page at `/`. Everything else needs sign-in.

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
  - `index.ts`: `serviceApi()`, `publicApi()` and `serverApi()` (server components: the user, or the service account when signed out). Route handlers get theirs from `defineRoute`.
  - `types.ts`: the spec aliases
- `src/lib/app-api/` is the browser's typed client for our own `/api` routes:
  - one client per domain (`eventsApi`, `participationApi`, `clubsApi`, `authApi`, `uploadsApi`); no token argument, because the session cookie rides along
  - the shared `call()` in `core.ts`
  - the response types in `types/<domain>.ts`, which each route declares with `NextResponse.json<T>()`
  - the zod schemas the routes validate with, in `schemas/<domain>.ts`

### Rules

1. **Only the server calls the backend:** route handlers, server components and, later, server actions. The browser never calls the backend directly, and `BACKEND_URL` and the service account never reach it.
   - Every file in `src/lib/api/` starts with `import "server-only"`, except `generated/` and `types.ts`. Those two hold types only, so client components may use them with `import type`.
   - **The one exception (from 7.1):** the realtime socket. The browser fetches the access token from `/api/realtime/token`, keeps it in memory only, and connects to `wss://<api host>/ws` with it in the STOMP CONNECT frame (ARCHITECTURE §9). Nothing else in the browser talks to the backend.
2. **No raw fetch to the backend.** Only `client.ts` reads `env.BACKEND_URL`. ESLint allows `openapi-fetch` and `~/lib/api/generated/*` only inside `src/lib/api/`.
   - Cognito, Google OAuth, Apple, Google Maps, S3 and OpenStreetMap aren't in the spec and stay plain `fetch`.
3. **One service file per spec tag, and each function is named after its operationId,** like the iOS `APIClient` methods.
   - Path parameters are positional arguments. Query and body come as one object typed from `Operations[...]`.
   - Wrap only the operations the app uses, never the whole spec.
4. **Backend data types come only from the spec:** `Schemas["..."]`, or an alias in `src/lib/api/types.ts`. Never hand-write an interface for anything the backend sends or receives.
   - The Zod checks in `src/lib/app-api/schemas/<domain>.ts` stay, but a schema whose output goes to the backend must `satisfies` the spec type.
   - When the spec marks a field optional, handle the missing case (`?? ""` or a conditional render). Don't use `!` or `as`.
5. **The checked-in spec is prod's, and the site must keep working on prod.** Refresh it with `/update-openapi prod`. A `dev` run is only for a look; don't check it in.
   - An endpoint or field that exists only on dev waits until it reaches prod.
   - Multi-ticketing and the ban/block error codes were dev-only until they reached prod on 2026-11-30. The checks that kept them dormant on prod (ticket checkout appears only when the backend sends `toPayment`, for example) still work and can stay.
6. **Never edit `openapi/openapi.yaml` or `src/lib/api/generated/` by hand.** Regenerate them instead. `npm run check` fails if `schema.d.ts` doesn't match the YAML.

### How to add an endpoint

1. Check that it's in `openapi/openapi.yaml`. If not, refresh the spec with `/update-openapi prod`. If the endpoint is only on dev, it waits until it reaches prod (rule 5).
2. Add a function named after its operationId to `src/lib/api/services/<tag>.ts`, wrapped in `unwrap("<operationId>", client.<METHOD>(...))`. For a new tag, add a new file and register it in `createTogedaApi` (`src/lib/api/index.ts`).
3. Call it from a route handler (built with `defineRoute`, `src/lib/http/defineRoute.ts`) or a server loader. In a route, let failures throw: `defineRoute` maps them, bans and blocks included. Catch only a case the route answers differently (`users/me` turns a 404 into `needsProfile`), with `isNotFound`, `isConflict` and the others in `src/lib/api/errors.ts`.
4. If the UI names the type, add an alias to `src/lib/api/types.ts`.
5. If the browser calls a new route, add its input schema to `src/lib/app-api/schemas/<domain>.ts`, its types to `types/<domain>.ts` and a function to the domain's client (`src/lib/app-api/<domain>.ts`), then its query options in `src/lib/query/<domain>.ts` (key from `keys.ts`, `unwrap()` turns a refusal into a thrown `AppApiError`) and the hook that reads it in the feature's `hooks/`.

### Refreshing the spec

`/update-openapi [prod|dev]` downloads the live spec, regenerates the types, type-checks and reports what changed. After any manual change to the YAML, run `npm run api:generate`.

## Security

The details and the header values are in ARCHITECTURE §4, §6 and §7. The checklist for routes and client flows is in `.claude/skills/port-from-ios/references/web-rules.md`.

**Tokens and secrets**
- Tokens live only in httpOnly, SameSite=Lax cookies (Secure, with the `__Host-` prefix, in production), owned by `lib/auth/cookies.ts`. Browser code reads who is signed in from `useSession()` and never sees a token.
- Never put a token, password, personal data or secret in localStorage, a URL, a log line or a client bundle.
- Only `NEXT_PUBLIC_*` values reach the browser, and only public keys go there.
- Env is read through `src/env.js`.

**Every route handler**
- Built with `defineRoute` (`src/lib/http/defineRoute.ts`; the skeleton is in `web-rules.md`). `src/test/architecture.test.ts` fails on a handler that isn't.
- It runs, in this order: the session read (a local JWT check), the rate limit (required on every route; per person when signed in, else per IP; sign-in routes always per IP), 401, zod validation of the path, query and body, the call, the error mapping (`routeError`: bans, blocks, 409, 5xx).
- `forwardMessage` is stated on every route: the backend's message goes to the person only when it is written for them. A ban's message always does, as on iOS.
- It answers a typed, minimal body (`Pick<>`). Every answer carries `Cache-Control: private, no-store`.

**Requests**
- GET never changes anything. Writes use POST, PUT, PATCH or DELETE, which the middleware checks for a same-origin `Origin` (`lib/http/csrf.ts`).

**Never trust the browser** for amounts, identity or permissions:
- The backend prices.
- The user comes from the verified session, never from a body field.
- The UI may hide an action, but the backend decides.

**Send only what the viewer may see**
- Shape DTOs on the server.
- Coarsen an exact location for someone who hasn't joined.
- Leave out other people's private fields.

**Errors**
- Branch on status and `code`, never on message text.
- Forward the backend's message only when it is written for this user.
- Event and club bans show the Removed state.
- An account or device block signs the user out and goes to `/blocked`.

**User content**
- Render it as text; never `dangerouslySetInnerHTML`.
- Links get `rel="noopener noreferrer nofollow"` and the off-platform guard.

**Redirects:** `returnTo` and every redirect target must be a same-origin relative path (`lib/links`).

**Uploads**
- Only through `/api/uploads/presign`, which keeps a bucket allow-list and checks type and size.
- Images are re-encoded on a canvas before upload, which strips EXIF and GPS.

**localStorage**
- Only for harmless per-viewer preferences (filters, recents, drafts).
- Wrap every access in try/catch and validate what you read back with zod.
- Clear it on sign-out.

**Query cache**
- On the server, only `requestQueryClient()` (one per request); never a module-level client, which would carry one person's data to the next.
- In the browser, one client per tab: `QueryProvider` empties it the moment the session changes (sign-in, sign-out, a 401), then reads again what is still on screen and enabled, and per-user data shows only while signed in. Never swap the client: every `useQuery` keeps the one it started with.
- A prefetch ends up in the page's HTML: prefetch only what that viewer's own `/api` route would return them.
- Nothing from the cache is persisted, and no devtools ship.

**CSP**
- No inline script, inline event handler or `eval`. Scripts that our code adds with `createElement` need no nonce (`'strict-dynamic'`). The first inline script or `<Script>` reads the nonce from the request then (`x-nonce`, ARCHITECTURE §7).
- A new third-party origin goes into `src/lib/http/csp.ts` on purpose, in the same change that needs it, with a comment saying what loads it.

**Location:** ask for geolocation only after a user action. Never send precise coordinates the feature doesn't need.

## Design

The full version is in ARCHITECTURE §8. The iOS → web mapping and every primitive's contract are in `.claude/skills/port-from-ios/references/ui-adaptation.md`.

**Look**
- **Dark-only, Geist** (the user's choice, 2026-12-03). No light theme and no `dark:` variants.
- **Colours come from the role tokens** in `src/styles/globals.css` (ARCHITECTURE §8): `bg-canvas`, `bg-surface`, `bg-glass`, `bg-fill`, `border-hairline`, `text-fg-muted`, `bg-primary`, `ring-focus`, …, never raw `stone-*`, `white` or `black`. A one-off alpha uses `fg/<n>` (`border-fg/20`); a role that repeats gets a name. A test enforces it.
- **Icons** come from `Icon` (Heroicons by name; add the ones you need) or `BrandIcon` (logos), never an inline `<svg>`.
- **No shadows,** the same rule as iOS. Get depth from glass (`bg-glass backdrop-blur`), hairline borders and tints.
- **Monochrome with semantic tints:** emerald for success or price, amber for pending or warning, red for destructive or ended, blue for info.
- **Shapes:** `rounded-xl` for buttons and inputs, `rounded-2xl` for cards, `rounded-full` for pills and avatars.
- **Text hierarchy:** `text-sm font-semibold` is the workhorse (iOS `.subheadline` semibold). Secondary text is `text-sm text-fg-muted`; metadata is `text-xs`.

**Layout by width**
- **Phone (< 768 px), the iOS shell:**
  - bottom tab bar: Home, Map, +, Chats (iOS's name; the URL is `/messages`), Profile
  - a top bar per page
  - bottom sheets
  - 44 px touch targets
  - `dvh` units and safe-area insets
  - the tab bar hides in chat rooms and on `(focus)` routes
- **Tablet (768–1023 px):** icon rail (the sidebar's narrow form: one `SideNav`).
- **Signed out:** no navigation: a slim bar with the logo and Log in, and the welcome page at `/` (decided 2026-12-04).
- **Desktop (≥ 1024 px):** labeled sidebar and a right rail ≥ 1280 px. Desktop is designed on purpose:
  - grids
  - two panes for messages
  - a side list on the map
  - hover states
  - `/` focuses search
- Show and hide by **viewport**, never by user agent. The user agent only picks the app-store link.

**Route or sheet?** A route for anything linkable, long or paged; a `Sheet` for short task steps that return where the user was.

**Every state** is designed, built and QA'd for each screen: loading (skeleton in the real layout), processing, empty, error with retry, success, disabled with a reason, signed out, removed or blocked, not found, app-only.

**Accessibility is required:**
- semantic elements, one `h1` per page
- labels on every input and icon button
- a visible `focus-visible` ring
- dialogs that trap and return focus
- `aria-live` for async results
- contrast at `fg-muted` or lighter for small text
- `motion-safe:` on animations

**Copy and formats**
- Copy is iOS's, verbatim. Change it only where the platform differs ("Tap" → "Select"), and list each change in the spec.
- Money and dates use `lib/format`: `€20`, `€20.50`, `Free`, `Today`/`Tomorrow`, en-GB in the viewer's time zone.

**Native app:** a dismissible "Get the app" banner on phones only. `StoreModal` only for what the web truly can't do.

## Code

- **TypeScript stays strict.** No `any`, and no `!` or `as` on backend data. Prefer `unknown`, then narrow.
- **Server components by default;** `"use client"` only on interactive leaves. Load heavy, rarely opened UI (Stripe, Maps, the cropper, STOMP) with `next/dynamic` or on demand.
- **State:**
  - server state lives in TanStack Query, with keys from `lib/query/keys.ts` and read options in `lib/query/<domain>.ts`
  - a sheet's flow state (its pages, its copy of the viewer, busy flags) stays in the sheet: it decides once when it opens, and a background refresh never moves its page
  - a read the flow makes itself (after an action, in a poll) uses `readFresh()`: fresh, one try, into the cache
  - a paged list uses `usePagedList`; refresh it after a change with `refreshPagedList()`, not `invalidateQueries`
  - UI state stays local
  - a React context only for a flow-scoped state (a join sheet)
  - no global stores
- **Logic ported from iOS** (rules, formatting, state machines, paging) goes into `features/<x>/logic/` as pure TypeScript.
  - Port every matching `UnitTests/*Tests.swift` case to Vitest with the same inputs and outputs.
  - A rule without an iOS test gets cases from the spec.
- **Shared over copied:**
  - Before building UI, check `components/` and ARCHITECTURE §10 (the shared building blocks).
  - The first time two features need the same piece, make it a configurable building block in its shared folder.
  - Extend it with a prop or variant; never fork it or paste another modal shell, list, row or icon.
- **Keep files focused.** A component over about 250 lines, or one that does two jobs, gets split. Route handlers and pages stay thin.
- **Naming:**
  - `PascalCase.tsx` for components
  - `useThing.ts` for hooks
  - kebab-case folders
  - `thing.test.ts` next to `thing.ts`
  - Server loaders are named `getX`, mutations are verbs (`joinEvent`).
- **Errors are visible:** every failure path ends in a designed state or a toast. No empty `catch {}`.
- **Clean code:**
  - Comments say why, not what.
  - No commented-out code.
  - No TODO without a ticket number from the ROADMAP.
  - Lint warnings get fixed.
- **Verification before a PR:** `npm run check` and `npm run build` pass, then Chrome QA at 390 × 844, 768 × 1024 and 1280 × 800 with a keyboard pass. Report failures with their output; never skip them.

## Commands

- `npm run dev`: dev server. `.env` sets `BACKEND_URL`; override it in the shell, for example `BACKEND_URL=<the test backend> npm run dev`. Develop and QA against the test backend by default. Production is allowed for testing, but stop before anything that changes real data.
- `npm run check`: spec and types in sync, then lint, then `tsc`, then the Vitest tests.
- `npm run test`: the Vitest tests only (`src/**/*.test.ts`). `server-only` is stubbed, so server modules can be tested.
- `npm run build`: production build.

## Porting iOS features

`/port-from-ios <feature, catalog slug or roadmap ticket>` rebuilds a feature of the iOS app (`/Users/borislavl/Documents/SwiftUI/TogedaTest3`) here:
1. It checks what fits the web.
2. It writes a spec to `ios-port/<slug>/` (gitignored).
3. It waits for a go.
4. It builds, tests and checks the result in Chrome.

Its references (`.claude/skills/port-from-ios/references/`) describe the code as of ticket 0.4, including the re-checked known-issues table in `web-rules.md`.

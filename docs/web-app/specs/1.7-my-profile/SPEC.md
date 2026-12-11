# My profile: iOS → web

iOS `b22554b` on `main` · web `bfcb244` on `claude/1-7-my-profile-b811f9` (ticket 1.1 + ticket 1.3 merged in) · 2026-12-08 · size **L**

Ticket **1.7 · My profile** (`docs/web-app/ROADMAP.md`). The branch is cut from `web/1.1-auth-pages` with `web/1.3-media` merged in, because the photo viewer is 1.3's.

## Context

`/profile` is the fifth tab: the signed-in person looking at their own profile. It is the hub for everything about *them* — their photos, who they are, how many friends and events they have, their badges, the badge they are working towards with its referral code, and the events and clubs they belong to. It is also where Edit, Wallet, Settings and Share hang off.

On the web it matters because it is the first page that proves the account is real to its owner: until now a signed-in person on `app.togeda.net` could see other people's events and clubs but nothing of their own. It is a **read-only** screen: every action on it is a link to somewhere else. Nothing on this page writes.

It is also the base for two tickets deliberately waiting on it: **1.8** (`/profile/edit`) and **1.9** (`/user/[userId]`, the same screen for someone else).

## iOS sources read

| File | What it decides |
|---|---|
| `Core/ProfileView/View/ProfileView.swift` | the screen's order: carousel, identity block, stats row, Edit/Wallet, About, badge task, Events, Clubs; the gear menu; the skeleton branch |
| `Core/ProfileView/ViewModel/ProfileViewModel.swift` | the seven concurrent reads, their page sizes, the initial values each read falls back to, and `BadgeTask.current(in:)` |
| `Core/ProfileView/View/Tabs/AboutTab.swift` | the About card: `isAboutInfo`, the chip order, height/gender/socials, Interests, Bio |
| `Core/ProfileView/View/Tabs/UserTaskView.swift` | the badge-task card: emoji disc, title, description, counter, progress bar, referral code + Copy, "Badges Left" |
| `Core/ProfileView/View/Tabs/EventTab.swift` | the Events strip: heading, count, View All, the horizontal row, the own-profile empty state |
| `Core/ProfileView/View/Tabs/ClubsTab.swift` | the Clubs strip, same shape |
| `Core/ProfileView/View/Tabs/BadgesTab.swift` | **dead** — commented out in `ProfileView.swift:155`, loops a placeholder image 30× |
| `Core/ProfileView/View/Components/EventComponent.swift` | the compact event card |
| `Core/ProfileView/View/Components/GroupComponent.swift` | the compact club card |
| `Core/ProfileView/View/Components/ProfileStatusTags.swift` | `PartnerSeal`/`AmbassadorSeal` next to the name, `PartnerTag`/`AmbassadorTag` as About chips |
| `Core/ProfileView/View/UserStats.swift` | one stat cell: value above, title below |
| `Core/ProfileView/View/UserProfileSkeletonView.swift` | the skeleton |
| `Helpers/DateHelpers.swift:124` | `calculateAge` |
| `Helpers/StringHelpers.swift:10, 109, 119` | `formatBigNumbers`, `convertCmToFeetAndInches`, `createURLLink` |
| `Helpers/ExternalAppsDeepLinks.swift:104-185` | the four social URLs and `linkedInURLToName` |
| `Services/APIClient.swift:494-710` | which operationId each wrapper calls, and each one's page size |
| `UnitTests/BadgeTaskSelectionTests.swift` | the six badge-task selection cases, ported verbatim |

Also read: `openapi/openapi.yaml` for all nine operations (dumped in `api-map.md`), `docs/web-app/ROADMAP.md` §1.7–1.10 and §3.6, §5.1, §6.1 for where the destinations land, `docs/web-app/ARCHITECTURE.md` §8 and §10.

## Glossary

| Term | Meaning |
|---|---|
| **stat** | one of the three cells in the row under the identity block: Friends, Events, Likes (+ no-shows) |
| **badge** | an award already earned (`Badge`: id, title, emoji `image`, `description`) |
| **badge task** | the award being worked towards (`BadgeTask`: title, `counterName`, `currentNumber`/`completionNumber`, optional `badge`) |
| **badge supply** | how many Early Adopter / Super User badges the world has left (`BadgeSupplyDto`) |
| **strip** | the horizontally scrolling row of compact cards in the Events and Clubs sections |
| **About chip** | a capsule in the About card: a badge, a role seal, education, height, gender, relationship, workout, personality, or a social handle |

## Web-fit check

| Piece | Verdict | Web approach |
|---|---|---|
| Photo carousel (`TabView` pager, 2:3) | **adapt** | the existing `ImageGallery` (hero + thumbnail strip + `ImageViewer`), with a new `aspect="profile"` option. `ui-adaptation.md` maps the iOS pager onto this component |
| Identity block (name, seal, occupation, age, city) | port as is | |
| Stats row (3 cells, 2 dividers) | port as is | three links, not four — see Rule 6 |
| Edit / Wallet buttons | port as is | `<Link>`s with `buttonClasses({ variant: "secondary" })`; both destinations are stubs |
| About card | port as is, one quirk fixed | see Rule 14 |
| Badge definition sheet | **web addition** | the ROADMAP asks for it; iOS has no such sheet. See Open question 1 |
| Badge task card | port as is | Copy flips to "Copied" instead of iOS's silent `UIPasteboard` (Rule 22) |
| Events / Clubs strips | port as is | create buttons go to the Create menu's destinations (Rule 25) |
| Skeleton | **adapt** | the real layout's shapes, not iOS's stale ones (Rule 28) |
| Gear menu: Settings, Share | port as is | |
| Gear menu: "Insta Story" | **app-only, dropped** | `userVm.showInstaOverlay` renders an Instagram-Story image and hands it to the Instagram app. Nothing to port; the ROADMAP lists the menu as Settings + Share |
| `BadgesTab` ("Badges" + View All + 30 placeholder circles) | **out of scope** | dead in iOS (CLAUDE.md § Not on the web). Its skeleton row is dropped too |
| `VerifyPhoneProfileTab` | **out of scope** | also commented out in `ProfileView.swift:157-159` |
| Pull to refresh | **substitute** | `refetchOnWindowFocus` (the cache default) plus a 30 s `staleTime`; `ui-adaptation.md` § Pull to refresh |
| iOS `onAppear` second branch (`getFriendList(0, 1)` to correct a cached `friendsCount`) | port as is | and for the same reason — see Rule 5 |

No blockers. Nothing is dev-only: every one of the nine operations is on prod and every schema matches (`api-map.md`).

## Behaviour

### `/profile` — the only screen this ticket adds

- **Entry points:** the Profile tab (phone tab bar, rail, sidebar — all three already point at `/profile`), and `/settings`' Back button.
- **Who sees what:** the signed-in person only. A signed-out visitor is sent to `/login?returnTo=%2Fprofile` by the page itself: the `(main)` layout only swaps the navigation for a slim bar and turns nobody away, and `src/middleware.ts`'s `SIGNED_IN_PATHS` is still empty until 1.5. Every page this ticket adds calls `requireSession(path)` (`src/lib/auth/session.ts`), the stub destinations included — ticket 1.10 hit the same gap on `/settings` and wrote `requireSettingsSession`, which is the same three lines; the two should become one at stage close. A signed-in person with no profile yet never reaches it: `AccountChecks` has the About-you step open over every page.
- **Walkthrough:**
  1. The page renders the shell's `TopBar` ("Profile") with a gear `Menu` at its end.
  2. The skeleton shows while `me` loads, in the real layout.
  3. `me` lands: the carousel, the name (with its role seal), occupation · age, city, the stats row with `friendsCount` and `participatedPostsCount`, and the Edit/Wallet buttons.
  4. `stats` lands: Likes gets its number, the no-shows line appears, Friends is corrected.
  5. `badges` lands: the About card's badge chips appear; the badge-task card appears under it when there is a task.
  6. `events` and `clubs` land: each strip shows its count, View All and its cards — or its empty state.
  7. Selecting a photo opens `ImageViewer`. Selecting a badge chip opens the badge sheet. Copy copies the referral code. Every other control is a link.
- **States:**

| State | How it looks |
|---|---|
| loading | `ProfileSkeleton` in the real layout (Rule 28). Each later section shows its own `Skeleton` shapes while its query is pending |
| empty | no photos → the carousel is absent, nothing shifts. No badges → no chips. No badge task → no card. No events / clubs → iOS's own empty state with the create button |
| error | `me` fails → a `Banner` with "We couldn't load your profile." and a Retry that refetches. A strip's query failing → the heading stays and a `Banner` under it says so, with Try again (Rule 29). Badges failing → the chips and the task card are absent, as iOS leaves them; the page still works |
| success | n/a: nothing on this page writes |
| disabled | a badge chip with no `description` is not a button (Rule 18) |
| processing | n/a: no actions. Copy's "Copied" is a confirmation, not a pending state |
| signed out | redirected to `/login?returnTo=%2Fprofile` before anything renders |
| removed / blocked | an account block comes from `defineRoute`'s 403 with a `caseId`; `AccountChecks` + ticket 1.6 own it, this page adds nothing. An event or club ban cannot happen: these reads are about the viewer |
| not found | `/api/users/me` 404 → `needsProfile`; `meQuery` turns it into `null` and `AccountChecks` already has the About-you step open. The page renders its skeleton behind it |
| dormant on prod | n/a: everything is on prod (`api-map.md`) |

- **After it's done:** nothing. The page is all reads. The shell's own `useMe()` shares `userKeys.me()`, so when `/profile` refreshes `me` the avatar in the nav follows.

## Rules

1. **The profile reads seven things, and a failed read leaves its part of the screen out** — `ProfileViewModel.swift:224-331`, where `posts` → `[]`, `postsCount` → 0, `noShows` → 0, `likesCount` → 0, `clubs` → `[]`, `clubsCount` → 0, `badges` → `[]`, `currentBadgeTask` → nil and `badgeSupply` → `{0, 0}`: iOS runs them in a task group and each `catch` only prints.
   **Deviation, deliberate, in where the fallback lives.** The *screen* behaves as iOS does — the section is absent, the page still works (Rule 29) — but a **route** does not swallow its own failures and answer 0. Showing "0 friends" to someone with fifty is wrong information rather than missing information, and a swallowed error would also hide a 401 or an account block from `defineRoute`, which is what signs the person out and sends them to `/blocked`. So each route lets its reads throw and the browser leaves that section out.
2. **Events: page 0, size 15** — `ProfileViewModel.swift:226`, `APIClient.swift:617-619`. `getUserPosts` takes a `pageable` object (`page`/`size`/`sort`), not `pageNumber`/`pageSize`.
3. **Clubs: page 0, size 15** — `ProfileViewModel.swift:287`, `APIClient.swift:622-624`. `getUserClubs` takes `pageNumber`/`pageSize`.
4. **Likes is a count, not a list: `receivedRatingsForParticipatedEvents(me, page 0, size 1).listCount`** — `ProfileViewModel.swift:276`, `APIClient.swift:682-684`. The rows themselves are ticket 3.6's.
5. **Friends is read twice on purpose.** The number first comes from `me.friendsCount`, then `getFriends(me, page 0, size 1).listCount` corrects it — `ProfileView.swift:196-200`. iOS does this because `userVm.currentUser` is cached for the app's lifetime; the web needs it for the same reason, because `userKeys.me()` is shared with the shell's `useMe()` and has a 30 s `staleTime`, so opening `/profile` can hydrate from a reading taken elsewhere.
6. **The stats row is three cells with two dividers, and three destinations** — `ProfileView.swift:95-122`. Friends → the friends list; Events → the user's events list; **Likes *and* the no-shows line are one cell and one link** → reviews. (Four *numbers*, three links — which is how the ROADMAP already groups them.)
7. **Counts are `formatBigNumbers`; no-shows is the raw number** — `ProfileView.swift:97, 105, 112-113`. 999 → "999", 1500 → "1.5K", 2000000 → "2.0M" (`lib/format/numbers.ts`, already ported). The no-shows line is `"\(viewModel.noShows) no shows"`, unformatted.
8. **The no-shows line is coloured by its count: < 5 grey, 5–9 yellow, ≥ 10 red** — `ProfileView.swift:115-116`. Web: `text-fg-muted` / `text-amber-300` / `text-red-300`.
9. **The name line is "firstName lastName", at most 2 lines, with the role seal beside it** — `ProfileView.swift:45-57`. `PARTNER` → a silver "P" seal, `AMBASSADOR` → a gold "A" seal, anything else → nothing.
10. **Occupation and age sit on one wrapping line; the age chip is absent when the birth date can't be read** — `ProfileView.swift:60-80`. Age reads `"\(age)y"`.
11. **Age is whole years from a `yyyy-MM-dd` string in the viewer's time zone** — `DateHelpers.swift:124-141`. iOS builds the date from Y-M-D only, deliberately, to dodge DST.
12. **City is `user.location.name`, not `locationCityAndCountry`** — `ProfileView.swift:84-86` (the composed version is commented out on line 83).
13. **The About card's "About Me" block holds, in this order:** role tag, badge chips, education, height, gender (only when `visibleGender`), relationship, workout, personality, Instagram, TikTok, X, LinkedIn — `AboutTab.swift:22-152`.
14. **The "About Me" heading shows only when the block has at least one chip.** iOS's `isAboutInfo` (`AboutTab.swift:219-225`) tests `!= nil` while the chips also test `!isEmpty`, so an empty-string `education` gives iOS a heading with nothing under it. The web computes the chips first and shows the heading when there are any. **Deviation, deliberate** — the quirk is a visible glitch, not a rule.
15. **Height reads `"180 cm (5' 10\")"`** — `AboutTab.swift:43-56`, `StringHelpers.swift:109-117`: whole feet, whole remaining inches, truncated not rounded.
16. **Gender is the enum capitalised** — `AboutTab.swift:59`: `MALE` → "Male", `FEMALE` → "Female".
17. **LinkedIn shows a name, not a URL:** the segment after `/in/`, split on `-`, first two parts capitalised — `ExternalAppsDeepLinks.swift:121-144`. Fewer than two parts, or no `/in/`, falls back to the literal "Linkedin" (`AboutTab.swift:139`).
18. **Social chips are links; a chip without a destination is plain text.** iOS opens `instagram://user?username=` with an `https://www.instagram.com/<handle>/` fallback, `snssdk1233://user/profile/<handle>` → `https://www.tiktok.com/@<handle>`, `twitter://user?screen_name=` → `https://x.com/<handle>`, and LinkedIn's stored URL as it is — `ExternalAppsDeepLinks.swift:104-185`. The web has no app schemes, so it uses the `https` form. All four get `target="_blank" rel="noopener noreferrer nofollow"`.
19. **Interests are "icon name" chips, all of them, on your own profile** — `AboutTab.swift:160-172`. (Someone else's profile uses `InterestsWrapper`, which is 1.9's.)
20. **Bio is iOS's `ExpandableText`, 4 lines then "read more"** — `AboutTab.swift:177-203`. The web clamps to 4 lines with a "read more" button (`ui-adaptation.md`). iOS also runs `.offPlatformLinkGuard()` over it; the web renders the bio as **plain text with no autolinking**, so no link is created and there is nothing to guard. `features/links`' `LinkGuard` (ARCHITECTURE §10) stays unbuilt until a ticket renders links inside user text.
21. **The badge task shown is the first one still in progress, else the one with the highest id** — `ProfileViewModel.swift:325-331`. `currentNumber < completionNumber` is "in progress", so a count at or past `completionNumber` counts as finished; a task with no `id` loses the tie-break. Six cases in `UnitTests/BadgeTaskSelectionTests.swift`, ported verbatim.
22. **The badge-task card holds, in order:** the badge's emoji (`badgeTask.badge?.image ?? "🏅"`) on a disc, the task title, a Description block (the task's own `description`, else the badge's), `"<counterName>: (<current>/<completion>)"`, a progress bar, "Referral Code:", the code with a Copy button, and "Badges Left: n" — `UserTaskView.swift:31-124`.
23. **"Badges Left" appears only for the two known titles:** `"Early Adopter"` → `earlyAdopterBadgesLeft ?? 0`, `"Super User"` → `superUserBadgesLeft ?? 0` — `UserTaskView.swift:113-124`. Any other title shows no line.
24. **A strip shows its count and View All only when it has rows** — `EventTab.swift:27-41`, `ClubsTab.swift:25-42`. Heading, then `formatBigNumbers(count)` in grey, then View All at the end.
25. **The own-profile empty state has iOS's copy and an icon:** Events → "No events" / "Create Event"; Clubs → "No Clubs" / "Create Club" — `EventTab.swift:88-104`, `ClubsTab.swift:86-102`. Note the capital C in "No Clubs". Until Stage 5 the buttons lead to the Create menu's own destinations (`/create/event`, `/create/club`, from `components/layout/nav.ts`), which render "coming to the web".
26. **The compact event card** shows, over the first photo with a bottom gradient: "Hosted" when the owner is the viewer, the owner's name, the title (2 lines), then a wrapping row of date (or "Ended" in red when `status == HAS_ENDED`, or "Anyday" when there is no `fromDate`), `participants/max` (or just participants), and `locationCityAndCountry` — `EventComponent.swift:17-123`.
27. **The compact club card** shows: "Admin" when `currentUserRole == ADMIN`, the owner's name, the title, then "Ask to join" (when `askToJoin`) or the capitalised accessibility, the member count, and `club.location.name` — `GroupComponent.swift:17-109`.
28. **The skeleton follows the real layout.** iOS's `UserProfileSkeletonView` still draws a 4-circle row for `BadgesTab`, which the screen no longer renders, and three identical chip rows for About. The web's skeleton covers what the web actually paints: photo block, name line, two meta lines, three stat cells, two buttons, an About card (heading + chip rows), and the two strip headings with one card placeholder each. **Deviation, deliberate** — ARCHITECTURE §8 requires "a skeleton in the real layout".
29. **A section whose read failed keeps the page working** (Rule 1), but it never pretends to be empty. The badge chips and the task card are simply absent, as on iOS. **The two strips say "We couldn't load your events / clubs." with a Try again**, because the alternative — iOS's own — is to draw "No events" at someone who has fifty, which reads as lost data (ticket 1.10 found the same reading in `usePagedList` and added a `loadFailed` flag for it). Rows already on screen survive a failed refresh. `me` failing shows the page's error state, because without it there is no page. The stats row keeps `me.friendsCount` for Friends and leaves the Likes number off, its cell still a link.
30. **Nothing on this page writes.** Every control is a link, a photo viewer, a sheet or a clipboard copy.

## Exact copy

| Where | iOS text (verbatim) | Web text (if different, with why) |
|---|---|---|
| Top bar | — (iOS hides the nav bar) | "Profile" — the shell's `TopBar` names every tab root (ticket 0.7) |
| Stat titles | "Friends", "Events", "Likes" | same |
| No-shows line | `"\(noShows) no shows"` | same |
| Buttons | "Edit", "Wallet" | same |
| About headings | "About Me", "Interests", "Bio" | same |
| Role chips | "Ambassador", "Partner" | same |
| Height chip | `"180 cm (5' 10\")"` | same |
| LinkedIn fallback | "Linkedin" | same (iOS's spelling, kept) |
| Bio expander | "read more" | same |
| Badge task | "Description:", `"<counterName>: (<n>/<m>)"`, "Referral Code:", "Copy", `"Badges Left: \(n)"` | same; Copy shows "Copied" for 1.5 s after it copies (Rule 22) |
| Events section | "Events", "View All", "No events", "Create Event" | same |
| Clubs section | "Clubs", "View All", "No Clubs", "Create Club" | same |
| Gear menu | "Settings", "Share via", ("Insta Story") | "Settings", **"Share"** — the ROADMAP's wording; "Share via" names iOS's system share sheet, which the web does not have. "Insta Story" is dropped (app-only) |
| Share sheet | — (iOS uses `ShareLink`) | "Share profile", "Copy link", "Copied", "Share…" — new, no iOS counterpart |
| Badge sheet | — (no iOS counterpart) | the badge's own title as the heading, its `description` as the body — see Open question 1 |
| `me` error | — (iOS prints to the console) | "We couldn't load your profile.", "Try again" — the repo's `Banner` + retry pattern |

## API contract

`api-map.md` has the full table. All nine operations exist in `openapi/openapi.yaml` **and on prod**, and no schema they touch differs on prod — nothing to gate.

### Existing

#### `getUserInfo`: `GET /users/{userId}`
- **Used for:** the identity block, `friendsCount`, `participatedPostsCount`, `interests`, `details`, `userRole`, `visibleGender`, `profilePhotos`, `location`.
- **Web route:** `src/app/api/users/me/route.ts` (**exists**, ticket 0.2/1.1) · `users:me` 60/min · auth: user.
- **Response to the browser:** `MeResponse = UserInfo`, the whole DTO. Pre-existing; it is the viewer's own record. Not touched by this ticket.

### New — one route per group the screen uses, not one per operation

#### `GET /api/users/me/stats` — `getFriends` + `receivedRatingsForParticipatedEvents` + `getUserNoShows`
- **Used for:** the three numbers the stats row cannot get from `me`.
- **Web route:** `src/app/api/users/me/stats/route.ts` (new) · `users:me:stats` 60/min · auth: user · no input.
- **Request:** three concurrent backend reads, `getFriends(me, 0, 1)`, `receivedRatingsForParticipatedEvents(me, 0, 1)`, `getUserNoShows(me)`. A failure is answered, not swallowed (Rule 1).
- **Response:** `MeStatsResponse = { friends: number; likes: number; noShows: number }`.
- **Errors → UI:**

| Status / code | Meaning | UI |
|---|---|---|
| 401 | session gone | `core.ts` fires `togeda:session-ended`; `SessionProvider` signs out |
| 403 + `caseId` | account block | ticket 1.6 / `AccountChecks` |
| 5xx | backend down | the row keeps `me`'s Friends number; Likes and no-shows are absent (Rule 29) |

- **Prod:** on prod.

#### `GET /api/users/me/badges` — `getBadges` + `getBadgeTasks` + `getBadgeSupply`
- **Used for:** the About card's badge chips, the badge-task card, "Badges Left".
- **Web route:** `src/app/api/users/me/badges/route.ts` (new) · `users:me:badges` 60/min · auth: user · no input.
- **Request:** three concurrent reads (Rule 1). The route picks the task with `badgeTaskToShow` (Rule 21) so only one crosses the wire.
- **Response:** `MeBadgesResponse = { badges: Badge[]; task: BadgeTask | null; supply: BadgeSupply }`. Every field is already minimal (`Badge` is 4 fields, `BadgeSupplyDto` 2) and all of it is about the viewer, so nothing is picked down further.
- **Errors → UI:** as above; a failure leaves the chips and the card absent.
- **Prod:** on prod.

#### `GET /api/users/me/events?pageNumber&pageSize` — `getUserPosts`
- **Used for:** the Events strip (page 0, size 15) and its count.
- **Web route:** `src/app/api/users/me/events/route.ts` (new) · `users:me:events` 60/min · auth: user.
- **Request:** `pagedQuerySchema` — `pageNumber` `z.coerce.number().int().min(0).max(1000)`, `pageSize` `.int().min(1).max(50)`. Sent to the backend as `pageable: { page, size }` (Rule 2).
- **Response:** `MeEventsResponse = { items: EventCardData[]; listCount: number; lastPage: boolean }`, where `EventCardData` is a `Pick` of `PostResponseDto`: `id`, `title`, `status`, `participantsCount`, `maximumPeople`, `fromDate`, plus `image: string | null`, `owner: Pick<MiniUser, "id" | "firstName" | "lastName">` and `location: Pick<BaseLocation, "name" | "city" | "state" | "country">`.
  **Why a `Pick`:** the full DTO carries the owner's `birthDate`, `profilePhotos`, `occupation` and `location` (other people's data the card never draws), the event's `description` and exact coordinates, `chatRoomId`, `payment`, `requiredTiers` and 20 more fields — web-rules rule 6.
- **Errors → UI:** as above; a failure leaves the strip's empty state showing (Rule 29).
- **Prod:** on prod.

#### `GET /api/users/me/clubs?pageNumber&pageSize` — `getUserClubs`
- **Used for:** the Clubs strip (page 0, size 15) and its count.
- **Web route:** `src/app/api/users/me/clubs/route.ts` (new) · `users:me:clubs` 60/min · auth: user.
- **Request:** the same `pagedQuerySchema`; sent as `pageNumber`/`pageSize` (Rule 3).
- **Response:** `MeClubsResponse = { items: ClubCardData[]; listCount: number; lastPage: boolean }`, where `ClubCardData` is a `Pick` of `ClubDto`: `id`, `title`, `accessibility`, `askToJoin`, `membersCount`, `currentUserRole`, plus `image`, `owner` and `location: Pick<BaseLocation, "name">`.
  **Why a `Pick`:** the full DTO carries `previewMembers` (other people), `tiers`, `permissions`, `memories`, `currentUserSubscription`, `description` and the club's coordinates.
- **Prod:** on prod.

### Not used, and why

- `getFriends` is used **only** for its `listCount` (Rule 5). The friends list itself is ticket 6.1.
- `getUserNoShows` returns `IntegerResponseDto { data: number }` — the count only, as iOS reads it.

## Web flow design

- **URLs:**
  - `/profile` — the page (noindex, nofollow: it is private).
  - `/api/users/me/{stats,badges,events,clubs}` — the four new routes.
  - **Six** destination stubs this ticket must create so no stat, button or View All dead-ends: `/profile/edit` (1.8), `/settings/wallet` (5.1), `/user/[userId]/events` (1.9), `/user/[userId]/clubs` (1.9 — the Clubs strip's View All, iOS `allUserGroups`, which an earlier draft of this spec missed), `/user/[userId]/friends` (6.1), `/user/[userId]/reviews` (3.6). Each is `TopBar` + `AppOnlyState`, the pattern ticket 0.7 set for "a destination a later ticket builds". None of them reads data.
  - No `/in-app/` twin: `/profile` is not shareable (the share link points at the person's `/user/<id>`, which is 1.9's).
- **Entry points on the web:** the Profile tab in all three navs (already wired).
- **Signed-out path:** the page redirects to `/login?returnTo=%2Fprofile` (`loginPath`, ticket 1.1). No `AuthDialog`: there is no action to resume, the whole page needs an account.
- **Back, reload, share:** everything is a route, so Back and reload work. Reload re-reads; the skeleton covers it. The page itself is not shared.
- **Mobile vs desktop:**
  - **390:** one column, `PageContainer width="reading"`. The carousel is full-column, `aspect-2/3` — iOS's own ratio, a frame 1.5 screen-widths tall (`ProfileView.swift:42`). Stats are three equal cells. Edit/Wallet are two half-width buttons. The strips scroll horizontally with `w-40` cards.
  - **768:** the rail appears (shell). The carousel shortens to `aspect-4/5`, so a 2:3 photo doesn't swallow a wide reading column; cards go to `w-44`.
  - **1280:** the sidebar appears. The page keeps a reading column — a profile is a reading page, and 1.9 will want the same frame. Hover states on every card, chip-link and menu row.

## Adaptation decisions

| iOS pattern | Web pattern | Why |
|---|---|---|
| `TabView` photo pager with dots | `ImageGallery` (hero + thumbnail strip) + `ImageViewer`, new `aspect="profile"` | `ui-adaptation.md` maps the 2:3 carousel onto this component; it already has keyboard paging, a counter and download. Building a second swipeable pager would fork a shared block |
| Gear button that opens a `Menu` | `TopBar actions` + the existing `Menu` | same semantics; `Menu` already does arrow keys, Escape and click-outside |
| `ShareLink` (system sheet) | `ShareSheet` (`features/sharing`), ARCHITECTURE §10's block in its first, minimal form: the link, Copy, and a "Share…" button when `navigator.share` exists | one code path everywhere, keyboard-reachable, and no `ToastProvider` to mount for a single confirmation |
| `UIPasteboard.general.string = code` with no feedback | Copy flips to "Copied" for 1.5 s, in an `aria-live` region | a silent copy on the web leaves no evidence it worked; the repo already does this in `ImageViewer` ("Saved") |
| `ExpandableText` | `line-clamp-4` + a "read more" button, as `ExpandableText` in `components/entity` | ARCHITECTURE §10 puts it there; 1.9 and the event page reuse it |
| `.refreshable` pull-to-refresh | the cache's `refetchOnWindowFocus` + 30 s `staleTime` | `ui-adaptation.md` § Pull to refresh |
| `blinking(duration:)` skeleton | `Skeleton` (`motion-safe:animate-pulse`) | the repo's primitive |
| `CommodityColor.gold/.silver.linearGradient` seals | `amber-300` ("A") and `fg-soft` ("P") discs through `Icon` | no gradient tokens exist and ARCHITECTURE §8's palette is monochrome + semantic tints; a gradient would be a new colour system for two glyphs |
| Seven independent `group.addTask` reads | four `/api` routes grouped by what the screen draws together, each read falling back to its iOS initial value | 8 routes for 8 numbers would be 8 rate limits and 8 round trips for one screen; grouping keeps the concurrency on the server (`Promise.all` over settled results) and matches Rule 1 exactly |
| `isAboutInfo` | chips computed first, heading shown when there are any | fixes a visible iOS glitch (Rule 14) |
| iOS's skeleton shapes | the web layout's shapes | Rule 28 |

## Security and abuse review

- **Every new route:** `defineRoute`, `auth: "user"`, its own rate limit (60/min each — these are status-style reads, the repo's figure for those), `errors.forwardMessage: false` (profile data: the backend's wording could leak internals), `Cache-Control: private, no-store` from `defineRoute`.
- **Identity comes only from the session.** Every route uses `user.sub` as the `userId`. **No route takes a user id**, in the path, the query or a body, so none of them can be pointed at someone else. This is why they live under `/api/users/me` and not `/api/users/[userId]`.
- **The browser is trusted with nothing.** There are no amounts, no permissions and no writes. `pageNumber`/`pageSize` are the only inputs and both are bounded.
- **What leaves the server:** the viewer's own record (already the case for `/api/users/me`), three counts, their badges, and a `Pick` of each event and club card. The `Pick`s exist to keep other people's `birthDate`, photos, occupation and location, and the entities' exact coordinates and descriptions, on the server.
- **Sensitive data in URLs:** none. The referral code is in a response body, never a query string. (`docs/web-app/QA-FINDINGS.md` §1.7 records that 18 backend endpoints take secrets in query strings; none of this ticket's nine do, and this ticket adds no such call.)
- **Races:** none to speak of — the five reads are independent and TanStack Query drops superseded answers by key. No debounce needed: nothing on the page is typed into.
- **Bans and blocks:** `defineRoute` maps a 403 with a `caseId` to the account-block shape; `AccountChecks` and ticket 1.6 handle it. An event or club ban cannot arise from reads about the viewer.
- **Off-platform links:** the four social chips open `https://instagram.com|tiktok.com|x.com` and the LinkedIn URL the person stored about themselves, each with `rel="noopener noreferrer nofollow" target="_blank"`. They are the viewer's own values on the viewer's own profile, which is why no `LinkGuard` is needed here; **1.9 must revisit this**, because there the same chips carry a *stranger's* URLs. The bio is rendered as plain text with no autolinking, so it creates no links at all (Rule 20).
- **CSP:** no new origin. Social links are navigations, not fetches or scripts. Photos come from the S3 hosts already in `img-src`.
- **localStorage:** none used.
- **Known issues from `web-rules.md` this feature touches:**
  - *"The photo gallery's button has no visible keyboard focus"* (`components/entity/ImageGallery.tsx`) — **already fixed by ticket 1.3's rewrite**; the merged file has `focus-visible:ring-2 focus-visible:ring-focus`. The table row can be struck when 1.3 merges.
  - *"Exact coordinates sent to the browser for ask-to-join events"* — not touched: this ticket's card `Pick`s send no coordinates at all.

## Reuse and new code

### Reuse (no changes)
`TopBar`, `TopBarLink`, `PageContainer`, `Menu` + `MenuItem`, `Card`, `Section`, `Tag`, `Divider`, `Skeleton`, `Banner`, `EmptyState`, `Avatar`, `Button` + `buttonClasses`, `Sheet`/`SheetFrame`/`SheetHeader`/`SheetBody`, `ImageViewer`, `Icon`, `BrandIcon`, `defineRoute`, `call`/`q` (`lib/app-api/core.ts`), `unwrap`/`AppApiError`, `meQuery`, `formatBigNumbers`, `locationCityAndCountry`, `parseCalendarDate`, `loginPath`, `CREATE_ITEMS`, `AppOnlyState`.

### Extended
- `src/components/entity/ImageGallery.tsx` — a new `aspect?: "event" | "profile"` prop (default `"event"`, the current classes).
- `src/components/ui/Icon.tsx` — the icons the profile needs: `briefcase`, `cake`, `pencil-square`, `clipboard`, `academic-cap`, `heart`, `puzzle-piece`, `arrows-up-down`, `user`, `eye`, `seal`, `share`.
- `src/components/ui/BrandIcon.tsx` — `instagram`, `tiktok`, `x`, `linkedin`.
- `src/components/layout/nav.ts` — `CREATE_EVENT_PATH` / `CREATE_CLUB_PATH` exported so the strips' create buttons and `CREATE_ITEMS` share one source.
- `src/lib/query/keys.ts` — `userKeys.meStats/meBadges/meEvents/meClubs`.
- `src/lib/api/services/users.ts` — `getUserPosts`, `getUserClubs`, `getUserNoShows`, `receivedRatingsForParticipatedEvents`, `getBadges`, `getBadgeTasks`, `getBadgeSupply`, `getFriends`.
- `src/lib/api/types.ts` — `Badge`, `BadgeTask`, `BadgeSupply` aliases.
- `src/lib/format/dates.ts` — `calculateAge`.
- `src/lib/format/numbers.ts` — `heightLabel`.
- `src/lib/auth/session.ts` — `requireSession(path)`, the signed-out guard every `(main)` page that shows a person their own data has to call for itself.
- `src/components/ui/Tag.tsx` — `tagClasses()`, so a chip that is really a link or a button keeps the one look (the pattern `buttonClasses()` set).
- `src/lib/format/dates.ts` — `dateAndTime` **moved down** here from `features/event-join/logic/dates.ts`: the compact event card and the join sheets both write dates this way, which is what CLAUDE.md § Code means by a shared building block. Its test moved with it; `summaryDateText` and `welcomeDateLines` stay in the sheet's slice and import it.
- `src/test/api-routes.test.ts` — the four new routes.

### New primitives in `src/components/ui/`
None. `ExpandableText` goes to `components/entity/` (ARCHITECTURE §10), `ShareSheet` to `features/sharing/components/`.

### New files

| Path | What |
|---|---|
| `src/app/(main)/profile/page.tsx` | rewritten: the signed-out redirect, metadata, the client screen |
| `src/app/(main)/profile/edit/page.tsx` | stub (1.8) |
| `src/app/(main)/settings/wallet/page.tsx` | stub (5.1) |
| `src/app/(main)/user/[userId]/events/page.tsx` | stub (1.9) |
| `src/app/(main)/user/[userId]/clubs/page.tsx` | stub (1.9) |
| `src/app/(main)/user/[userId]/friends/page.tsx` | stub (6.1) |
| `src/app/(main)/user/[userId]/reviews/page.tsx` | stub (3.6) |
| `src/app/api/users/me/stats/route.ts` | Rule 1, 4, 5 |
| `src/app/api/users/me/badges/route.ts` | Rules 1, 21 |
| `src/app/api/users/me/events/route.ts` | Rule 2 |
| `src/app/api/users/me/clubs/route.ts` | Rule 3 |
| `src/lib/app-api/users.ts` | `usersApi`: the four calls |
| `src/lib/app-api/types/users.ts` | the four response types, `EventCardData`, `ClubCardData` |
| `src/lib/app-api/schemas/users.ts` | `pagedQuerySchema` |
| `src/lib/query/users.ts` (extended) | `meStatsQuery`, `meBadgesQuery`, `meEventsQuery`, `meClubsQuery` |
| `src/features/profile/logic/badge-task.ts` + `.test.ts` | Rule 21 + the six iOS cases |
| `src/features/profile/logic/socials.ts` + `.test.ts` | Rules 17, 18 |
| `src/features/profile/logic/about.ts` + `.test.ts` | Rules 13–16: the About chip list |
| `src/features/profile/components/MyProfile.tsx` | the client screen: the queries and the order |
| `src/features/profile/components/ProfileMenu.tsx` | the top bar's gear: Settings, Share, and the share sheet |
| `src/features/profile/components/ProfileHeader.tsx` | carousel + identity + stats + buttons |
| `src/features/profile/components/ProfileStats.tsx` | Rules 6–8 |
| `src/features/profile/components/RoleSeal.tsx` | Rule 9 |
| `src/features/profile/components/AboutCard.tsx` | Rules 13–20 |
| `src/features/profile/components/BadgeSheet.tsx` | the badge definition sheet |
| `src/features/profile/components/BadgeTaskCard.tsx` | Rules 22, 23 |
| `src/features/profile/components/ProfileStrip.tsx` | the shared shell for both strips (Rules 24, 25) |
| `src/features/profile/components/ProfileSkeleton.tsx` | Rule 28 |
| `src/features/feed/components/EventCard.tsx` | Rule 26 — ARCHITECTURE §10's shared card, compact look |
| `src/features/feed/components/ClubCard.tsx` | Rule 27 |
| `src/features/feed/components/parts.tsx` | the photo frame and the "icon value" fact both cards share |
| `src/features/feed/README.md` | the slice's scope |
| `src/features/sharing/components/ShareSheet.tsx` | the share sheet |
| `src/features/sharing/README.md` | the slice's scope |
| `src/components/entity/ExpandableText.tsx` | Rule 20 |

### Changed files
`src/app/(main)/profile/page.tsx`, `src/components/entity/ImageGallery.tsx`, `src/components/ui/Icon.tsx`, `src/components/ui/BrandIcon.tsx`, `src/components/layout/nav.ts`, `src/lib/api/services/users.ts`, `src/lib/api/types.ts`, `src/lib/format/dates.ts` (+ test), `src/lib/format/numbers.ts` (+ test), `src/lib/links/urls.ts` (`shareUrl("user", id)`), `src/lib/query/keys.ts`, `src/lib/query/users.ts`, `src/test/api-routes.test.ts`, `src/features/profile/README.md`, `src/components/entity/README.md`, `CLAUDE.md`, `docs/web-app/ROADMAP.md` (status).

## Phases

| # | Goal | Files | Done when |
|---|---|---|---|
| 1 | Backend services, aliases, schemas, the four routes, the `usersApi` client, query options and keys | `lib/api/services/users.ts`, `lib/api/types.ts`, `lib/app-api/{users,types/users,schemas/users}.ts`, `app/api/users/me/*`, `lib/query/{keys,users}.ts`, `test/api-routes.test.ts` | `npm run check` green; each route answers its shape against the real backend |
| 2 | Pure logic + Vitest | `features/profile/logic/{badge-task,socials,about}.ts` + tests, `lib/format/{dates,numbers}.ts` + tests | all six `BadgeTaskSelectionTests` cases pass, plus the new cases |
| 3 | Shared blocks | `features/feed/components/{EventCard,ClubCard}.tsx`, `components/entity/ExpandableText.tsx`, `features/sharing/components/ShareSheet.tsx`, `ImageGallery` aspect, `Icon`, `BrandIcon` | they render from fixtures and pass the design-system test |
| 4 | The screen | `features/profile/components/*`, `app/(main)/profile/page.tsx` | the profile renders every section and state |
| 5 | Destinations and docs | the five stubs, `nav.ts`, READMEs, `CLAUDE.md`, ROADMAP | no link dead-ends; `npm run check` and `npm run build` green; Chrome QA done |

## Acceptance criteria

- [ ] `/profile` signed out redirects to `/login?returnTo=%2Fprofile`.
- [ ] `/profile` signed in shows the carousel, name, occupation · age, city, three stats, Edit and Wallet.
- [ ] `badgeTaskToShow` — ported from `UnitTests/BadgeTaskSelectionTests.swift` into `src/features/profile/logic/badge-task.test.ts`:
  - `[SuperUser(11/20, id 24584), EarlyAdopter(5/5, id 24143)]` → "Super User", **in either order**.
  - `[EarlyAdopter(3/5, id 24143)]` → `currentNumber` 3.
  - `[EarlyAdopter(5/5), SuperUser(20/20)]` → "Super User", in either order (highest id).
  - `[EarlyAdopter(6/5, id 24143), SuperUser(6/20, id 24584)]` → "Super User" (a count past completion is finished).
  - `[SuperUser(20/20, no id), EarlyAdopter(5/5, id 24143)]` → "Early Adopter" (no id loses).
  - `[]` → `null`.
- [ ] `calculateAge("1990-06-15")` is whole years in the viewer's time zone; a malformed string gives `null` and the age chip is absent.
- [ ] `heightLabel(180)` → `180 cm (5' 10")`.
- [ ] `linkedInUrlToName("https://www.linkedin.com/in/john-smith-123")` → `"John Smith"`; `".../in/john"` → `null` → the chip reads "Linkedin".
- [ ] The no-shows line is grey at 4, amber at 5 and at 9, red at 10.
- [ ] 1500 friends reads "1.5K"; 7 no-shows reads "7 no shows".
- [ ] The About Me heading is absent when there is no chip to put under it.
- [ ] A badge chip with a `description` opens the sheet; one without is not a button.
- [ ] "Badges Left" appears for "Early Adopter" and "Super User" and for no other title.
- [ ] Copy puts the referral code on the clipboard and reads "Copied" for 1.5 s.
- [ ] An empty Events strip shows "No events" and a "Create Event" button; an empty Clubs strip shows "No Clubs" and "Create Club".
- [ ] A strip with rows shows the count and View All; an empty one shows neither.
- [ ] Every stat, button and View All leads to a page that renders (a stub where its ticket is later).
- [ ] No `/api/users/me/*` route accepts a user id.
- [ ] `npm run check` and `npm run build` pass.

## QA script (Chrome, run automatically)

- **Data needed:** the owner's own signed-in account on the **production** backend (`.env`'s `BACKEND_URL`). Every step is a read. **Nothing is written, edited, deleted or submitted.**
- **Widths:** 390 × 844, 768 × 1024, 1280 × 800.
1. Signed out, open `/profile` → `/login?returnTo=%2Fprofile`.
2. Signed in, open `/profile` → the skeleton, then the full profile. Console clean, no CSP violation.
3. Read the numbers against the account's real figures; check the no-shows colour.
4. Select a photo → `ImageViewer` opens at it; arrow keys page; Escape closes and focus returns.
5. Select a badge chip → the sheet opens with that badge's text; Escape closes it.
6. Copy the referral code → "Copied"; paste it somewhere to confirm.
7. Open each of Friends, Events, Likes, Edit, Wallet, both View Alls → each renders (stub or real); Back returns.
8. Gear menu → Settings goes to `/settings`; Share opens the sheet and Copy link works.
9. Re-run at 768 and 1280: the rail then the sidebar, the carousel's aspect, hover states.
- **Keyboard-only pass:** Tab from the top bar through the gear menu (arrow keys, Escape), the photos, every stat link, Edit, Wallet, each badge chip (sheet traps and returns focus), read more, Copy, each card, View All, the create buttons. Every stop has a visible ring.
- **Prod check:** n/a in the usual sense — `api-map.md` shows nothing dev-only, and QA runs against prod, so the prod path is the one tested.

## QA run (2026-12-08)

**Signed-in pages were never rendered against the real backend.** The local `.env` in this worktree
and in the main checkout holds placeholder Cognito values (`placeholder-client-id`), so
`/api/auth/login` answers `400 ResourceNotFoundException` and no session can be created here. That is
an environment gap, not a defect in 1.7: the parent session confirmed it independently against its
own copy. Everything below was run instead against **fixtures injected one layer below the backend
client** — a temporary, never-committed patch to `lib/api/client.ts`'s `fetch:` option and
`lib/auth/session.ts`'s `readSession`, switched between cases (`full`, `empty`, `fail`, `mefail`,
`slow`) by a file read per request. The patch was reverted before the commit; `grep QA_FIXTURES src/`
is empty and the signed-out checks were re-run afterwards on the clean tree.

**Seen and correct** (390 × 844 and 768 × 1024 in the app's browser pane, 1280 × 800 and a second
pass in Chrome; the pane's viewport emulation was used because Chrome on macOS will not resize below
its minimum window width):

- Signed out: `/profile`, `/profile/edit`, `/settings/wallet` and the four `/user/[userId]` lists all
  `307` to `/login?returnTo=<their own path>`; the four `/api/users/me/*` routes answer `401`.
- Skeleton, then the loaded profile; the strips' own placeholders while their reads are still out.
- Full profile: 2:3 hero with its thumbnails, name with the ambassador seal, occupation, age, city,
  the three stats with "7 no shows" in amber, Edit and Wallet, About (role, badges, education,
  height, gender, relationship, workout, personality, the four socials with LinkedIn read as a name),
  Interests, the clamped bio with read more / read less, the badge-task card, both strips.
- Event cards: "Hosted" on your own, the owner's name on someone else's, "Tomorrow", "Ended" in red,
  "Anyday" with no date, `participants/max` and the bare count when there is no maximum.
- Club cards: "Admin" on your own, Public / Private / "Ask to join", member count, city.
- Empty: no photos, no About card, no badge-task card, `0` stats, "No events" + Create Event and
  "No Clubs" + Create Club.
- Failed: the page's own "We couldn't load your profile." with Try again when `me` fails; the strips'
  "We couldn't load your events." / "…your clubs." with a Try again that recovers; Friends and Events
  falling back to the profile's own counts when the stats read fails, Likes left blank, no-shows and
  the badge chips and task card absent.
- Badge sheet opens from a chip with that badge's text; photo viewer opens at the photo selected;
  both return focus to what opened them on Escape.
- Referral Copy: "Copied" with "Code copied" announced (Chrome), and the designed failure,
  "Couldn't copy the code.", where the clipboard is blocked (the app's browser pane).
- Share: the gear menu, the sheet with `https://api.togeda.net/in-app/user?id=…`, Copy link →
  "Copied" and "Link copied", "Share…" where `navigator.share` exists.
- Keyboard: tab order runs top bar → photos → stats → Edit → Wallet → badge chips → socials →
  read more → Copy → cards → View All, every stop named and ringed; the gear menu opens on ArrowDown
  and moves on the arrows; the share sheet traps Tab.

**Two defects found and fixed** (commit `61ff5de`):

1. A dialog opened from a `Menu` row had nothing to return focus to, because the row unmounts as the
   menu closes, so Escape dropped the keyboard user at the top of the page. `Menu` now focuses its
   button before running the action.
2. Both strips' "View All" links read alike out of context; each now carries its heading in its name.

**Found, not changed** (both pre-date this ticket):

- `ImageGallery` keys its slides by `src`, so an entity with the same photo URL twice logs React's
  duplicate-key warning. Reachable only with duplicate uploads; the fix is one line in a 1.3 file.
- With an empty `profilePhotos` the hero is absent rather than showing a placeholder. iOS requires a
  photo at sign-up, so this is only reachable through backend data.

**Still unseen, for whoever runs the signed-in pass:**

- Every screen above with the owner's **real** data: the real photo count and aspect, real name
  lengths, the real stats and their no-shows colour, the account's real badges and badge task (and
  whether `badge-task` picks the same one iOS shows), the real referral code, real event and club
  rows, and whether the strips' 15-row page matches what iOS lists.
- A profile with **no** badge task left, where iOS shows the card gone — fixtures covered the empty
  list, not a real exhausted account.
- The destinations: Friends, Events, Likes, Edit, Wallet and both View Alls open their stub pages,
  and Back returns — checked signed out as stubs, never from a loaded profile.
- `/settings` from the gear, as a signed-in page.
- The native share sheet itself (`navigator.share`), which opens the OS dialog.
- Anything the production backend answers differently from the spec: a missing optional field, a
  larger page, a 403 or a ban on one of the five reads.

## Open questions

1. **The badge definition sheet has no iOS counterpart.** The ROADMAP asks for "badges with their definition sheet", but iOS renders a badge chip as plain, untappable text (`AboutTab.swift:28-36`) and shows a badge's `description` in exactly one place — inside the badge-*task* card (`UserTaskView.swift:55-70`). So the data exists and the ROADMAP asks for it, but there is no iOS copy to port for the sheet's own chrome.
   **Built as:** selecting a badge chip opens a `Sheet` headed by the badge's own title, with its `description` as the body; a badge whose `description` is missing or empty is not a button at all, so the sheet is never empty. No invented copy beyond that.
   **If the owner wants something else** (a heading of its own, the earned date, "View all badges"), it is a small change to one file.
2. **The profile share link points at `api.togeda.net`,** because that is what iOS does: `createURLLink(userID:)` uses `https://api.togeda.net/in-app/user?id=` for profiles while events and clubs use `app.togeda.net` (`StringHelpers.swift:119-134`). The ROADMAP hands the decision to **1.9** ("Decide whether the web's profile Share follows iOS or points at the web page; `shareUrl` takes `"event" | "club"` until then"). This ticket therefore adds `shareUrl("user", id)` with **iOS's host**, so the default is parity, and leaves the decision where the ROADMAP put it. 1.9 changes one line if the answer is the web page.

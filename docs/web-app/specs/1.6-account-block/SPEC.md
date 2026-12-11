# Account block: iOS → web

iOS `b22554b` on `main` · web `bfcb244` on `claude/1-6-account-block-8bee7e` (cut from `web/1.1-auth-pages`) · 2026-12-08 · size **M**

Ticket 1.6 `account-block` (ROADMAP §1.6). Both repos are clean at those SHAs; nothing in scope is uncommitted.

---

## Context

A Togeda admin bans an account. From that moment the backend refuses **every authenticated endpoint**
for that person with `403` + `errorCode` + `caseId`. Today on the web that refusal ends in a dead end:
the join sheets show a card reading "Access restricted · This device can't use Togeda right now." with a
Close button, sign the person out, and that is all. No case number, no reason, no way to appeal, and
nothing explaining why their account stopped working.

This ticket builds the web's version of iOS's `BlockedDeviceView`: a `/blocked` page that names the case,
shows the moderator's reason, takes an appeal, and lets the person re-check their status until the ban is
lifted. It is the only exit a banned person has, so it has to work while they are signed out.

**Who sees it:** any signed-in person whose account the backend has banned. Nobody else can reach it
(`/blocked` redirects to `/` without a case).

---

## iOS sources read

| File | What it decides |
|---|---|
| `TogedaTest3/Components/Sheets/BlockedDeviceView.swift` | The whole screen: layout, every string, the info card rows, the appeal card, both countdowns, the expandable reason, when the screen comes down |
| `TogedaTest3/Managers/BlockCaseStore.swift` | What is stored, where, the anchor/attempt-email split and why, when it is cleared |
| `TogedaTest3/Services/AuthService.swift` | `handleBlock` (lines 110–123), `fetchBlockCase` (141), `appeal` (180), `appealText` (231), `deviceHeaders` (95), `submitDeviceCheck` (130), `BlockCaseStore.clear()` on each successful auth call (251, 292, 429, 479) |
| `TogedaTest3/App/ViewModel/ContentViewModel.swift` | `presentBlockCase` (86–112): teardown order and the once-only guard; `checkStoredBlockCase` (118–122): the on-open re-check |
| `TogedaTest3/App/View/ContentView.swift` | `RootCover` priority (blocked > no internet > server error) and `interactiveDismissDisabled` |
| `TogedaTest3/Services/APIClient.swift` | `AuthenticationMiddleware` (110–125): the 403-with-caseId check on every authenticated endpoint; the live-session guard |
| `TogedaTest3/Managers/DeviceCheckManager.swift` | The DeviceCheck token and the `/app/config` `deviceBlocking.enabled` switch |
| `TogedaTest3/Managers/UserViewModel.swift:18` | Where the appeal's name/email actually come from: `saveIdentity` on every `currentUser` load |
| `TogedaTest3/Helpers/DateHelpers.swift:49` | `formatDateAndTime`: "Today, HH:mm" / "Tomorrow, HH:mm" / "dd.MM.yyyy, HH:mm" |

**Commits read in full:** `1e0347c` (Enforce device-level blocking end to end), `381b469` (Refine
device-block flow, appeals, and root cover presentation), `d3d31b0` (removal of the test escape hatches),
`4fdb6f8` (account bans on every authenticated endpoint), `cb1d878` (remove-and-ban: why club/event bans
must **not** trigger the app-wide block), `8015b45` (the `/app/config` device-blocking switch),
`1f8847f` (the merge that set the final shape).

**iOS unit tests:** none exist for this feature (`UnitTests/` has no block, case or appeal test). Every
Vitest case below therefore comes from this spec's rules, as CLAUDE.md § Code allows.

**Not available on this machine:** `android-handoff/device-block/`. The iOS repo's `.gitignore` has
`/android-handoff/`, and the `feature-catalog` skill says "the catalog stays local. Never commit it", so
it exists only on the owner's Mac and no clone can have it. See § ROADMAP corrections.

**Backend tickets:** B6 (ROADMAP line 119). `DeviceCheck-Backend-Ticket.md` existed at the iOS repo root
but commit `381b469` deleted it, so there is no written spec to inherit. A fresh one is written beside
this spec as `B6-BACKEND-TICKET.md`.

---

## Glossary

| Term | Meaning here |
|---|---|
| **Account ban** | The backend refuses this *account* everywhere: `403` `ACCOUNT_BANNED` + `caseId`. The only kind the web can receive. |
| **Device block** | The backend refuses this *device*: `403` `DEVICE_BLOCKED` + `caseId`. iOS-only — it needs a DeviceCheck token the web cannot produce (B6). |
| **Block** | Either of the two. Both are handled identically, as on iOS (`AuthService.swift:100–108`). |
| **Entity ban** | Removed-and-banned from one club or event: `403` `BANNED_FROM_CLUB` / `BANNED_FROM_EVENT`. **Not** a block — it shows the Removed state and must never sign anyone out (`cb1d878`). Already handled on the web. |
| **Case** | The moderation record: `caseId`, a status, a reason, an optional end date. |
| **Active** | The case's `status` value meaning **the block is lifted**. Counter-intuitive, and the single condition that lets a person leave `/blocked` (`BlockedDeviceView.swift:264`). |
| **Anchor identity** | The account the case belongs to: id, full name, email. Sent on an appeal as `claimedUserId` / `claimedFullName` / `claimedEmail`. |

---

## Web-fit check

| Piece | Verdict | Web approach |
|---|---|---|
| 403-with-caseId detection on every call | **already built** | `isAccountBlocked` in both `src/lib/api/errors.ts` (server) and `src/lib/app-api/errors.ts` (browser); `routeError` already answers `{ error, code, caseId }`. 1.6 adds only what *happens next*. |
| Persisting the case across sign-out (keychain) | substitute | One httpOnly cookie, `togeda_block`. |
| Non-dismissible full-screen cover | adapt | The `/blocked` route (linkable, reloadable, survives sign-out, no shell, `noindex`). |
| Case number, blocked-until, email, reason rows | port as is | A `Card` with `Divider`s. |
| Expandable reason ("Show more"/"Show less") | port as is | Line clamp + toggle, iOS's 320-character threshold and 6-line clamp. |
| Appeal ≤4000 chars with claimed identity | port as is | New `TextArea` primitive + `POST /api/blocked/appeal`. |
| Resend cooldown, refresh cooldown + countdown | port as is | One 1 s ticker, iOS's 5-minute constant for both. |
| Re-check on app open / foreground | adapt | On page load and on `visibilitychange` → visible. |
| Leaves only when the case is active | port as is | `status === "active"` clears the cookie and sends them to `/`. |
| Email-mismatch notice and the attempt/anchor split | **out of scope** | Unreachable on the web — see § Adaptation decisions. Contradicts the ROADMAP; see § ROADMAP corrections. |
| `submitDeviceCheckToken` | **out of scope** | Needs a web device signal: **B6**. Nothing on `/blocked` depends on it; see § What B6 blocks. |
| `X-Device-Check-Token` on auth calls | out of scope | Same reason. |
| `X-Block-Case-Id` on auth calls | **optional, see Open question 2** | In-spec on all five auth endpoints; only `/api/auth/google` reaches one from the web. |
| Admin appeals queue (`AppealsListView`, `getCase`, `approveAppeal`, `rejectAppeal`, `unblockUser`) | out of scope | Togeda staff admin tooling — CLAUDE.md § Not on the web. |
| `/app/config` `deviceBlocking.enabled` | out of scope | Already read by `getAppConfig()` (0.9). The web sends no device token, so the switch has nothing to gate here. |

No blockers for this ticket. B6 is a blocker for *enforcement*, not for the page.

---

## What already works today, and what 1.6 adds

This matters because the ROADMAP reads as if detection has to be built. It does not.

**Already on `feature/web-app`:**

1. `src/lib/api/errors.ts` — `TogedaApiError.caseId` / `.errorCode`, and `isAccountBlocked(err)`:
   `403` + a `caseId` + a code that is not an entity ban. Unknown future codes count as a block, as the
   spec instructs (`AuthBlockedError.errorCode` description).
2. `src/lib/http/route-helpers.ts` — `routeError` turns that into `403 { error, code, caseId }`, with the
   comment "which the person's /blocked page needs". Every route gets this through `defineRoute`.
3. `src/lib/app-api/errors.ts` — the browser's `isAccountBlocked(answer)`, with tests
   (`errors.test.ts:40–51`) covering `ACCOUNT_BANNED`, `DEVICE_BLOCKED`, an unknown code, and the
   negatives (no case, no code, entity bans, 401).
4. Five call sites already branch on it: `EventJoinProvider.tsx:109`, `useEventActions.ts:94`,
   `useEventPayment.ts:81`, `prepare.ts:46`, `useEventSheetFlow.ts:121`, `useMembershipFlow.ts:132,215`.
   Each shows a dead-end `BlockedPage` and calls `logout`.

**What 1.6 adds:**

| # | Addition |
|---|---|
| A1 | The `togeda_block` cookie and its reader/writer (`src/lib/auth/block-case.ts`). |
| A2 | `routeError` **writes that cookie and clears the session cookies** when it sees a block — one place, every route, no browser-asserted identity. |
| A3 | A browser-wide `ACCOUNT_BLOCKED` event from `call()` (next to today's 401 → `SESSION_ENDED_EVENT`), and one listener that signs out locally and goes to `/blocked`. The five existing branches above need no change. |
| A4 | The `/blocked` page, its loader, and the `features/account-block` slice. |
| A5 | Two routes: `GET /api/blocked/case`, `POST /api/blocked/appeal`. |
| A6 | A `block-case-controller` service file for `fetchBlockCase` and `appeal`. |
| A7 | The `TextArea` primitive (1.6 is its first caller; moved here from 1.1). |
| A8 | The middleware sends the four `(auth)` pages to `/blocked` while a case is open. |

---

## Behaviour

### The trigger (no screen of its own)

- **Entry points.** Any `/api` route whose backend call answers `403` with a `caseId` and a non-entity-ban
  code. In practice, for a signed-in banned person, that is the *first* route the page calls — on the
  event page, `/api/events/[eventId]/status`.
- **Server side** (`routeError`, one place):
  1. the answer stays `403 { error, code, caseId }`, exactly as today;
  2. the `togeda_block` cookie is written: `caseId` from the error, `userId` from the **verified session**
     (never a body field), and the name/email already held in the cookie;
  3. the session cookies are cleared with the attributes they were set with.
- **Browser side:** `call()` fires `ACCOUNT_BLOCKED` with the case id. `BlockGate` (mounted in the root
  layout next to `AccountChecks`) ends the session locally and `router.replace("/blocked")`.
- **Not the trigger:** an entity ban (`BANNED_FROM_CLUB` / `BANNED_FROM_EVENT`) — `isAccountBlocked`
  already excludes those, and `cb1d878` is explicit that they must not sign anyone out.
- **Sign-in does not carry the trigger.** 1.1 signs in straight to Cognito, which knows nothing about
  Togeda bans, so a banned person signs in successfully and is ejected by their first backend call. The
  exception is Google sign-in: `/api/auth/google` calls the backend's `googleSignIn`, whose `403` already
  flows through `routeError`, so A2 and A3 cover it with no extra code.
- **States:** there is no UI here. A failed cookie write (a route that already sent headers) cannot happen
  — `routeError` builds the response. A block seen during a *server render* is swallowed by
  `prefetch().catch()` (`src/lib/query/server.tsx`), so the browser's own status read is what triggers it.
  That is today's behaviour and 1.6 does not change it.

### `/blocked`

- **Entry points.** The redirect above; a reload or a bookmark of `/blocked`; the middleware bouncing
  `/login`, `/register`, `/verify` or `/forgot-password` while a case is open.
- **Who sees what.** Server-side: no `togeda_block` cookie, or one without a `caseId` → `redirect("/")`.
  With a case → the page renders from the cookie alone (case number and email are on screen before any
  network call), then the client fetches the live case.
- **Walkthrough.**
  1. 🚫, the title **Access restricted**, and the explanation paragraph.
  2. The info card: **Case number** (monospaced, selectable), **Blocked until** (only when the case has
     one), **Email** (from the cookie, only when there is one), **Reason** (only when the case has a
     non-empty one), each separated by a hairline divider.
  3. **Appeal** button → the appeal card replaces it: "Tell us what happened", the textarea, a counter,
     the result notice, and **Send appeal**.
  4. **Refresh status** at the bottom.
  5. The moment a status read answers `active`, the cookie is cleared and the person goes to `/`.
- **States**

| State | What it looks like |
|---|---|
| Loading the case | The card's case number and email are already there (cookie); the Blocked-until and Reason rows are `Skeleton` lines in their own place. No full-page spinner. |
| Case read failed | The card keeps what the cookie knows; under Refresh status: "Couldn't refresh. Check your connection and try again." The person is **never** let off the page by a failure (`ContentViewModel.swift:118–122`). |
| Case read returns 404 | Same as a failure. The cookie is not cleared: only `active` clears it. |
| Appeal idle | Send appeal disabled while the trimmed text is empty (`softDisabled`, so the reason can be read out). |
| Appeal sending | `Button loading` with "Sending…" (iOS "Sending..."; "…" per `ui-adaptation.md`). |
| Appeal sent | Green notice "Appeal submitted at <date>. Sending again replaces it.", button becomes "Send again" and counts down for 5 minutes. `aria-live="polite"`. |
| Appeal refused | Red notice with the backend's message, or "Couldn't send the appeal. Please try again." `role="alert"`. |
| Appeal network failure | "Couldn't send the appeal. Check your connection and try again." |
| Refresh counting down | "Refresh in M:SS", disabled, 50 % opacity, `aria-live="off"` (it ticks every second). |
| Empty | n/a: the page cannot render without a case. |
| Signed out | This *is* the signed-out state. The page needs no session and makes no authenticated call. |
| Not found | n/a: no dynamic segment. |
| Offline | The root `OfflineGate` cover sits on top, which is iOS's `RootCover` priority inverted — see Open question 3. |
| Dormant on prod | n/a: all three operations are live on prod (`api-map.md`). |
| App-only | n/a. |

- **After it's done.** `active` → the cookie goes, `router.replace("/")`, and the welcome page shows them
  signed out. iOS lands on `IntroView`, the same thing.

---

## Rules

Each cites the iOS source. Rules marked **(W)** are web-only mechanics with no iOS counterpart.

### Detection and teardown

1. A block is a `403` carrying a non-empty `caseId` whose `errorCode` is **not** `BANNED_FROM_CLUB` or
   `BANNED_FROM_EVENT`. `ACCOUNT_BANNED` and `DEVICE_BLOCKED` are handled identically, and an
   unrecognised code counts as a block — `AuthService.swift:100–108`, `APIClient.swift:117–120`,
   `AuthBlockedError.errorCode` description. *(Already implemented; tested.)*
2. An empty `caseId` is **not** a block and is left as an ordinary 403 — `AuthService.swift:112`.
3. A block signs the person out: session cookies cleared, the browser shown as signed out —
   `ContentViewModel.swift:86–89`.
4. The teardown runs once however many refused calls arrive — `ContentViewModel.swift:93–95`
   (`isClearingBlockedSession`). **(W)** On the web, `routeError` is idempotent: each refused call rewrites
   the same cookie values, and `BlockGate` ignores the event once it is already navigating.
5. iOS only acts on a refusal of the **live** session (`APIClient.swift:121–122`: the sent token still
   equals the current one), so a late answer from an already-dead session cannot re-raise the screen.
   **(W)** The web gets this for free: once the session cookies are gone, later calls answer `401`, not
   `403`, and the 401 path (`SESSION_ENDED_EVENT`) does not touch `/blocked`.
6. The push token is removed before the session is cleared, so a blocked device stops getting
   notifications — `ContentViewModel.swift:104`. **(W)** n/a until 8.1 (web push); noted there.
7. The Cognito refresh token is **not** revoked. iOS's `clearSession` likewise only drops the keychain.
   The token keeps working at Cognito but buys nothing: the backend refuses the account on every call.
   **(W)** Stated so the omission is deliberate, not forgotten.

### The stored case

8. The case survives sign-out and reinstall — `BlockCaseStore` doc comment; `clearSession()` never touches
   those keys. **(W)** The web's `togeda_block` cookie is separate from the three session cookies, so
   `sessionCookies.clear()` leaves it alone. It is **not** `__Host-`-prefixed-only: same attributes as the
   session cookies (httpOnly, SameSite=Lax, Path=/, Secure + `__Host-` in production).
9. Only non-empty values are written; a later, thinner 403 never blanks identity captured earlier —
   `BlockCaseStore.save` / `write`.
10. The identity comes from the signed-in user, captured while the session still worked
    (`UserViewModel.swift:18`), **not** from the case response — `BlockCaseStatusDto` has no name or email
    field. **(W)** `/api/users/me` writes `userId`, `fullName` and `email` into the cookie whenever it
    succeeds, and only when they differ from what is already there (one `Set-Cookie`, not one per read).
    `/api/auth/login`, `/api/auth/verify` and `/api/auth/google` record the email they signed in with, so a
    person banned before they ever loaded a profile still has an email on their appeal.
11. A successful auth call clears the stored case — `AuthService.swift:251, 292, 429, 479`. **(W)** On the
    web a Cognito sign-in is **not** proof that a ban was lifted, but it is proof of who is at the
    keyboard, so a successful sign-in replaces the cookie with just that person's email. This is what stops
    a second person on a shared browser inheriting the first person's blocked page. If they are banned too,
    their first backend call writes a fresh case.
12. **(W)** Identity is never taken from a request body. `userId` comes from the verified session;
    `fullName` and `email` come from the backend's own `UserInfoDto` or from the email the sign-in route
    was given. CLAUDE.md § Security, web-rules §3.
13. **(W)** Cookie lifetime: 180 days, refreshed on every write. A case older than that loses its row on
    the page but is rewritten by the next refused call, because the ban is still in force.

### The page

14. The screen cannot be dismissed; the only way off is a fetch whose `status` is `active` —
    `BlockedDeviceView.swift:12–13, 262–266`.
15. On open, and whenever the app becomes active, the case is fetched — `BlockedDeviceView.swift:71–77`.
    Neither of those starts the refresh cooldown. **(W)** Page load and `visibilitychange` → `visible`.
16. On app open a *stored* case is re-checked, and anything other than `active` (a failure included) keeps
    the person blocked — `ContentViewModel.swift:118–122`.
17. "Refresh status" sets the cooldown to **300 s** and then fetches; while it counts, the button reads
    "Refresh in M:SS", is disabled and sits at 60 % opacity — `BlockedDeviceView.swift:190–200`.
    (The web uses `disabled:opacity-50`, the repo's one disabled treatment.)
18. The countdown is `%d:%02d` — minutes, then zero-padded seconds — `BlockedDeviceView.swift:212`.
19. Both countdowns tick down once a second from one timer, and stop at zero —
    `BlockedDeviceView.swift:78–81`.
20. The appeal text is capped at **4000** characters, enforced as you type by truncation —
    `BlockedDeviceView.swift:147–149`. The schema's `maxLength` is 4000 (`AppealRequestDto`).
21. Send is disabled while the cooldown runs **or** the trimmed text is empty —
    `BlockedDeviceView.swift:182–184`.
22. A successful appeal records the time and starts the same **300 s** cooldown —
    `BlockedDeviceView.swift:277–279`.
23. The button reads "Send appeal" before the first send and "Send again" after, and "Send again in M:SS"
    while counting — `BlockedDeviceView.swift:215–220`.
24. A refused appeal shows the backend's message, else "Couldn't send the appeal. Please try again." A
    thrown call shows "Couldn't send the appeal. Check your connection and try again." —
    `BlockedDeviceView.swift:280–286`.
25. A sent appeal **replaces** the previous one, and the notice says so —
    `BlockedDeviceView.swift:167–170`.
26. The reason is body copy, clamped to **6 lines**, with a "Show more" / "Show less" toggle that appears
    only when the text is longer than **320 characters** — `BlockedDeviceView.swift:296–325`.
27. "Blocked until" appears only when the case has one, formatted "Today, HH:mm" / "Tomorrow, HH:mm" /
    "dd.MM.yyyy, HH:mm" in the viewer's time zone — `BlockedDeviceView.swift:96–102`,
    `DateHelpers.swift:49–61`.
28. The Reason row appears only when `caseDescription` is present and non-empty —
    `BlockedDeviceView.swift:126`.
29. The case number is selectable, so it can be copied into an email —
    `BlockedDeviceView.swift:90` (`textSelection(.enabled)`).
30. **(W)** The appeal's claims come from the cookie, never from the form. The form has one field: the
    text. (iOS does the same; its doc comment calling them "user-editable" is stale — commit `381b469`
    moved them to the keychain.)

### Out of scope, stated so nobody re-derives it

31. `submitDeviceCheck` runs before the session is cleared, while the access token still works, and is
    best-effort — `ContentViewModel.swift:100–103`, `AuthService.swift:125–139`. The web has no device
    token to send (**B6**), so the whole call is omitted.
32. `X-Device-Check-Token` and `X-Block-Case-Id` ride on every iOS auth request —
    `AuthService.swift:92–98`. The web omits both (see Open question 2 for the second).
33. `/app/config`'s `deviceBlocking.enabled` stops iOS generating tokens — `DeviceCheckManager.swift:24`,
    `8015b45`. `getAppConfig()` already reads it (0.9); 1.6 uses it for nothing, because there is no web
    token to suppress.

---

## Exact copy

Verbatim from `BlockedDeviceView.swift` unless the last column says otherwise.

| Where | iOS text | Web text |
|---|---|---|
| Title | `Access restricted` | same |
| Explanation | `This device can't use Togeda right now. If you think this is a mistake, send us an appeal and quote your case number.` | **`Your account can't use Togeda right now. If you think this is a mistake, send us an appeal and quote your case number.`** — platform change, see below |
| Info row label | `Case number` | same |
| Info row label | `Blocked until` | same |
| Info row label | `Email` | same |
| Info row label | `Reason` | same |
| Reveal the appeal form | `Appeal` | same |
| Appeal card title | `Tell us what happened` | same |
| Textarea placeholder | `Your message` | same |
| Appeal sent | `Appeal submitted at <date>. Sending again replaces it.` | same |
| Send, first time | `Send appeal` | same |
| Send, afterwards | `Send again` | same |
| Send, counting down | `Send again in %d:%02d` | same |
| Sending | `Sending...` | `Sending…` (U+2026, `ui-adaptation.md`) |
| Appeal failed | `Couldn't send the appeal. Please try again.` | same |
| Appeal failed, offline | `Couldn't send the appeal. Check your connection and try again.` | same |
| Appeal rate-limited | `Too many requests. Please try again later.` | same |
| Appeal 404 | `Case not found` | same |
| Refresh | `Refresh status` | same |
| Refresh, counting down | `Refresh in %d:%02d` | same |
| Refresh failed | `Couldn't refresh. Check your connection and try again.` | same |
| Reason toggle | `Show more` / `Show less` | same |
| Mismatch notice | `This case is registered to a different account. We'll include both emails so support can tell the two apart.` | **dropped** — unreachable on the web (§ Adaptation decisions) |
| Appeal text prefix | `[Submitted from a different email: <email>]\n\n` | **dropped** — same reason |

**The one copy change, and why.** iOS says "This device" because on iOS the block really is on the device:
DeviceCheck marks the phone, and a second account on it hits the same wall. The web sends no device
signal, so every block it can receive is `ACCOUNT_BANNED` — the account, not the browser. Telling someone
their *device* is blocked would be wrong, and would send them off to try another computer, where it would
work exactly as badly. Everything after the first clause is iOS's, word for word. **New copy also needed:**
a character counter, "`<n>` / 4000", which iOS has no equivalent for because SwiftUI truncates silently;
on the web a textarea that stops accepting keystrokes with no explanation reads as broken.

The two existing `BlockedPage` components (`features/club-membership/components/SimplePages.tsx:180`,
reused by `EventSheetPages.tsx:130`) keep iOS's device wording. They now flash for a moment at most
before the redirect, and changing them is out of this ticket's scope — listed as a follow-up.

---

## API contract

From `api-map.md`: all three operations are **in the web spec and live on prod**, and no schema they use
differs on prod. No `/update-openapi` run is needed, and nothing has to stay dormant.

| operationId | Method and path | Auth at the backend | Used for |
|---|---|---|---|
| `fetchBlockCase` | `GET /block-cases/{caseId}` | **none** (public) | status, reason, blocked-until |
| `appeal` | `POST /block-cases/{caseId}/appeal` | **none** (public) | submit or replace an appeal |
| `submitDeviceCheckToken` | `POST /block-cases/device-check` | none (public) | **out of scope — B6** |

All three are among the 26 of 219 paths in the spec with no `security:` requirement — which is what makes
this feature possible at all: a signed-out, banned person can still read their case and appeal.

### `fetchBlockCase`: `GET /block-cases/{caseId}`

- **Used for:** the info card, and the `active` check that ends the block.
- **Web route:** `src/app/api/blocked/case/route.ts` (new) · `GET` · rate limit `blocked:case` **20/min**
  · `auth: "none"` (per IP — the person is signed out by definition).
- **Request:** nothing. **The case id comes from the `togeda_block` cookie, not from the URL.** iOS can
  afford a case id in the path because it is the only client; a public web route taking one would let
  anyone who guesses an id read `caseDescription`, which holds the full moderation email about a named
  person. Keeping it in an httpOnly cookie removes that surface completely.
- **Response:** `BlockCaseResponse = { status?: string; caseDescription?: string; blockedUntil?: string }`
  — a `Pick` of `BlockCaseStatusDto`, which is already exactly those three fields. The case id and email
  are **not** echoed: the page has them from the cookie.
- **Side effect:** when `status === "active"`, the route clears the `togeda_block` cookie on its own
  answer, so the exit cannot be faked by the browser and cannot be missed by it either.
- **Errors → UI**

| Status / code | Meaning | UI |
|---|---|---|
| 200 `status: "active"` | the ban is lifted | cookie cleared → `router.replace("/")` |
| 200, any other status | still blocked | the card fills in |
| 400 / 404 | unknown or malformed case | the refresh-failed line; the person stays |
| 429 | over the limit | the refresh-failed line |
| 5xx → 502 | backend down | the refresh-failed line |
| no cookie | nothing to read | `404 { error: "No case" }`; the page would have redirected already |

- `errors: { fallback: "Couldn't refresh the case", forwardMessage: false }` — nothing the backend says
  about a case lookup is written for the person.
- **Prod:** live on prod.

### `appeal`: `POST /block-cases/{caseId}/appeal`

- **Used for:** sending, and replacing, an appeal.
- **Web route:** `src/app/api/blocked/appeal/route.ts` (new) · `POST` · rate limit `blocked:appeal`
  **5/min** per IP · `auth: "none"`. Tight because each one reaches a human support queue; the 5-minute
  client cooldown (rule 22) is the real pacing, and this is the flood guard behind it.
- **Request:** body `{ text: string }`, validated by `appealSchema` in
  `src/lib/app-api/schemas/blocked.ts`: `z.object({ text: z.string().trim().min(1).max(4000) })`. The
  route composes the backend body, which `satisfies z.ZodType<Schemas["AppealRequestDto"], …>`:
  `{ text, claimedUserId, claimedFullName, claimedEmail }`, the three claims taken **from the cookie**.
- **Response:** `AppealResponse = { success: boolean }` (`SuccessDto`).
- **Errors → UI**

| Status / code | Meaning | UI |
|---|---|---|
| 200 `success: true` | sent | the green notice, 5-minute cooldown |
| 200 `success: false` | the backend declined without an error | "Couldn't send the appeal. Please try again." |
| 400 / 409 | the backend's own objection (too soon, already decided, …) | the backend's message |
| 404 | case gone | "Case not found" |
| 429 | over the limit | "Too many requests. Please try again later." |
| 5xx → 502 | backend down | "Couldn't send the appeal. Please try again." |
| thrown (network) | offline | "Couldn't send the appeal. Check your connection and try again." |
| no cookie | no case to appeal | `404`; cannot be reached from the page |

- `errors: { fallback: "Couldn't send the appeal. Please try again.", forwardMessage: true }` — **true**,
  matching iOS (`AuthService.swift:206–216` surfaces the backend's message on 400, 409 and 500). These
  messages are about this person's own submission; they are the only way they learn *why* it was refused.
- **Prod:** live on prod.

### Service file

New: `src/lib/api/services/block-cases.ts` for tag `block-case-controller`, registered in
`createTogedaApi` (`src/lib/api/index.ts`) as `blockCases`. Two functions,
`fetchBlockCase(caseId)` and `appeal(caseId, body)`, each `unwrap("<operationId>", client.…)`. Both are
called with `publicApi()` — `defineRoute`'s `auth: "none"` already hands the handler that, and the
backend wants no bearer.

---

## Web flow design

- **URLs.** `/blocked` — a top-level route (`src/app/blocked/page.tsx`), not in `(main)`, `(focus)` or
  `(auth)`. It gets the root layout only: no shell, no tab bar, no sidebar, no "Get the app" banner, and
  no `AuthFlowProvider`. `export const metadata = { robots: { index: false, follow: false } }`. No query
  parameters: the case is in the cookie, never in a URL (CLAUDE.md § Security).
- **Entry points.**
  1. `BlockGate`'s `router.replace("/blocked")` after any refused call;
  2. a reload or bookmark;
  3. the middleware, from `/login`, `/register`, `/verify` and `/forgot-password`.
- **Signed-out path.** This page *is* the signed-out path. It makes no authenticated call and needs no
  session, which is the whole reason the case lives in a cookie.
- **Back, reload, share.** Reload re-renders from the cookie and re-reads the case. Back goes wherever the
  history goes; `router.replace` means the blocked page does not pile up in the stack. Public pages stay
  reachable — see Open question 1.
- **Mobile vs desktop.** One reading column, `max-w-2xl` (`ui-adaptation.md` § Layout: reading-width
  pages), centred, `min-h-dvh bg-canvas`, safe-area padding top and bottom. The same at every width; at
  390 px the buttons are full-width and ≥ 44 px tall, and the textarea is 10 rows as iOS reserves.
  No sticky bars: nothing here is a commitment the person scrolls past.
- **Headings.** One `h1` ("Access restricted"); the card's rows are `dt`/`dd`-style labels, not headings;
  the appeal card's title is an `h2`.

---

## Adaptation decisions

| iOS pattern | Web pattern | Why |
|---|---|---|
| `.fullScreenCover` with `interactiveDismissDisabled` | the `/blocked` route | The web has URLs: a route survives a reload, can be linked in a support email, and does not fight the back button. `ui-adaptation.md` maps `fullScreenCover` to "a route, or a full-viewport Sheet". A route, because the page is long enough to scroll and is not a step in a task. |
| Keychain (`BlockCaseStore`) | one httpOnly cookie | The only browser store that survives sign-out, is unreadable to scripts, and reaches the server, which is what writes it. localStorage is forbidden for this by CLAUDE.md (and a block must not be clearable by the page's own JS). |
| Case id in the request path | case id from the cookie | A public endpoint plus a guessable path would expose other people's moderation reasons. The browser never names the case it wants. |
| `handleBlock` called from the networking middleware | `routeError` writes the cookie | The one place that already decides "this is a block", with the verified session still in hand. No new trust in the browser and no extra round trip. |
| `onChange(of: scenePhase)` → re-fetch | `visibilitychange` → `visible` | The web's "came back to the app". |
| `TextField(axis: .vertical)` with silent truncation | `TextArea` with a visible "n / 4000" counter | A field that stops accepting characters without saying why reads as a bug in a browser. The cap itself is iOS's. |
| Anchor / attempt-email split and the mismatch notice | **one identity, no notice** | The split exists because an iOS block follows the *device*: person A earns it, person B signs in on the same phone and meets A's case. The web has no device block (B6), so every case belongs to the account that is signed in, and a successful sign-in replaces the cookie (rule 11) so a second person never inherits the first's case. There is no reachable state in which two emails differ, and CLAUDE.md § Code forbids building for impossible cases. **If B6 ever gives the web a device signal, this comes back** — the cookie's shape already has room for it. |
| `submitDeviceCheck` before the teardown | omitted | No web device token: **B6**. |
| `LoadingButton` | `Button loading` | Repo standard. |
| `ExpandableReasonText` | `line-clamp-6` plus a toggle | `ui-adaptation.md` § patterns. iOS's 320-character threshold is kept exactly. |
| `.ultraThinMaterial` card + hairline stroke | `Card` | Repo standard. |
| 🚫 at 90 pt | the same emoji, `text-7xl`, `aria-hidden` | It is content, not an icon, so it does not go through `Icon`; hidden from screen readers because the heading beneath says the same thing. |

---

## Security and abuse review

Against `web-rules.md` § Every new route handler.

**`GET /api/blocked/case`**
1. **Rate limit** `blocked:case` 20/min per IP. Real use is 1 manual refresh per 5 minutes plus page
   loads and tab focus; 20 absorbs a frustrated person without opening the public endpoint up.
2. **Validation:** no input at all. The cookie's JSON is parsed with zod, and anything malformed is
   treated as no case (and the cookie deleted). A case id that is not a plain id is refused before the
   backend is called: `z.string().min(1).max(100)`, the repo's shared `id` bound.
3. **Never trust the browser:** the browser cannot say which case to read. Identity is irrelevant here.
4. **Errors:** branches on status only; `forwardMessage: false`.
5. **Typed response:** `NextResponse.json<BlockCaseResponse>`, added to `src/test/api-routes.test.ts`.
6. **Send only what the UI needs:** three fields, which is the whole DTO. `caseDescription` is the
   moderator's text *about this person*, so it is theirs to read — and it only ever reaches the browser
   that holds the cookie.
7. **No `!`, no `as`:** every field of `BlockCaseStatusDto` is optional in the spec and is rendered
   conditionally.
8. **Server-only:** the new service file and `src/lib/auth/block-case.ts` both start with
   `import "server-only"`.
9. **Bans and blocks:** this endpoint is public, so it cannot answer one.

**`POST /api/blocked/appeal`**
1. **Rate limit** `blocked:appeal` 5/min per IP, plus the 5-minute client cooldown.
2. **Validation:** `text` trimmed, 1–4000, matching `AppealRequestDto.maxLength`. The composed backend
   body `satisfies` the spec type.
3. **Never trust the browser:** the three `claimed*` values come from the cookie, whose `userId` the
   server wrote from a **verified session** and whose name and email it wrote from the backend's own
   `UserInfoDto`. The form carries only free text. The backend's `claimed*` naming says it treats them as
   assertions regardless.
4. **Errors:** status and code only; `forwardMessage: true`, justified above and matching iOS.
5. **Typed response:** `NextResponse.json<AppealResponse>`, added to the route test.
6. **Send only what the UI needs:** `{ success }`.
7. **No `!`, no `as`.**
8. **Server-only** as above.
9. **Bans and blocks:** public endpoint.

**CSRF.** Both are `/api` writes or reads under the middleware's matcher; the appeal is a POST, so
`isAllowedApiRequest` already demands a same-origin `Origin`.

**The cookie.** `togeda_block`, httpOnly, SameSite=Lax, Path=/, Secure + `__Host-` in production, 180
days, written only by the server. It holds a case id, the person's own user id, their name and their
email — all data they already have, none of it a token or a secret, and none of it readable by script.
It is cleared by a successful sign-in (rule 11) and by an `active` case (route side effect).
`sessionCookies.clear()` does not touch it, which is the point. It adds ~200 bytes to requests while a
case is open, and nothing at all for everyone else — nothing is stored for people who are not blocked
except the identity line, which only exists for signed-in people and is what makes an appeal actionable.

**Abuse surface the design closes.** Without the cookie-not-path decision, `GET /block-cases/{caseId}` is
a public read of moderation text keyed on a guessable id, and any page on the web could have been built
to walk it. With it, the only way to read a case is to hold the cookie the server wrote.

**Abuse surface the design accepts.** A person can clear the cookie, or open a private window, and the
blocked page disappears. It comes straight back at their next backend call, because the ban lives on the
backend. Nothing is enforced client-side, and nothing can be: there is no web device identity (B6). This
is honest rather than theatrical — the alternative is a lock that only inconveniences people who do not
know about private windows.

**Races.** Two refused calls in flight write the same cookie values and fire two events; `BlockGate`
navigates once. A `Refresh status` pressed as a page-load fetch lands: both go through `readFresh()` on
one query key, which serialises them, and the cooldown is set by the button before its own call.

**Known pre-existing issues touched:** none of the rows in `web-rules.md` § Known pre-existing issues is
in this feature's path. The `register`-screen geolocation row and the exact-coordinates row sit on pages
this ticket does not open.

---

## Reuse and new code

**Reuse:** `Card`, `Divider`, `Button` (incl. `loading`, `softDisabled`), `Banner`, `Skeleton`,
`Spinner`, `Icon`, `Section`; `defineRoute`, `routeError`, `publicApi`, `unwrap`; `sessionCookies`'
attribute helpers; `call()` / `AppApiError` / `isAccountBlocked`; `readFresh` and `lib/query/keys.ts`;
`lib/format/dates.ts` (extended, not duplicated).

**New primitive in `src/components/ui/`:**
- `TextArea.tsx` — `Field`'s sibling for multi-line text: `label`, `error`, `hint`, `rows`, `maxLength`,
  `showCount`, `labelHidden`, `ref`. Same `useId` wiring (`htmlFor`, `aria-invalid`,
  `aria-describedby`), the same input classes, and the counter in an `aria-live="polite"` span that only
  speaks near the limit. 1.6 is its first caller, as the ROADMAP says; 1.5 and the create flows are its
  next ones.

**New files**

| Path | What |
|---|---|
| `src/lib/auth/block-case.ts` | the cookie: zod shape, read, write (merge, non-empty only), clear |
| `src/lib/api/services/block-cases.ts` | `fetchBlockCase`, `appeal` |
| `src/lib/app-api/schemas/blocked.ts` | `appealSchema` |
| `src/lib/app-api/types/blocked.ts` | `BlockCaseResponse`, `AppealResponse` |
| `src/lib/app-api/blocked.ts` | `blockedApi.getCase()`, `blockedApi.appeal()` |
| `src/lib/query/blocked.ts` | `blockCaseQuery()` |
| `src/app/api/blocked/case/route.ts`, `src/app/api/blocked/appeal/route.ts` | the two routes |
| `src/app/blocked/page.tsx` | the page (server: reads the cookie or redirects) |
| `src/features/account-block/README.md` | the slice's scope |
| `src/features/account-block/components/BlockedScreen.tsx` | the client screen |
| `src/features/account-block/components/BlockedInfoCard.tsx`, `AppealCard.tsx`, `ExpandableReason.tsx` | the three pieces (each well under 250 lines) |
| `src/features/account-block/components/BlockGate.tsx` | the `ACCOUNT_BLOCKED` listener |
| `src/features/account-block/hooks/useBlockCase.ts` | the status read, the two cooldowns, the appeal |
| `src/features/account-block/logic/countdown.ts` + `.test.ts` | `countdownText`, `appealButtonLabel`, `refreshButtonLabel`, `reasonNeedsToggle`, `canSendAppeal` |
| `src/components/ui/TextArea.tsx` | the primitive |

**Changed files**

| Path | Change |
|---|---|
| `src/lib/http/route-helpers.ts` | `routeError` takes the verified user and, on `isAccountBlocked`, writes the block cookie and clears the session cookies |
| `src/lib/http/defineRoute.ts` | passes the session's user to `routeError` |
| `src/lib/app-api/core.ts` | `ACCOUNT_BLOCKED_EVENT` + the 403-with-caseId dispatch, beside today's 401 |
| `src/app/layout.tsx` | mounts `BlockGate` |
| `src/app/api/users/me/route.ts` | records the identity in the cookie when it changes |
| `src/app/api/auth/login/route.ts`, `verify/route.ts`, `google/route.ts` | replace the cookie with the signed-in email (rule 11) |
| `src/middleware.ts` | the four `(auth)` paths bounce to `/blocked` while a case is open |
| `src/lib/format/dates.ts` | `formatDateAndTime` (iOS `DateHelpers.swift:49`) + tests |
| `src/lib/query/keys.ts` | the `blockCase` key |
| `src/test/api-routes.test.ts` | the two new calls |
| `src/components/ui/README.md`, `src/lib/auth/README.md` | the new pieces |
| `CLAUDE.md` | the 1.6 entry |

---

## Phases

| # | Goal | Files | Done when |
|---|---|---|---|
| 1 | The cookie, the service, the schemas, the two routes, the browser client and its query options | `lib/auth/block-case.ts`, `lib/api/services/block-cases.ts`, `lib/app-api/{schemas,types}/blocked.ts`, `lib/app-api/blocked.ts`, `lib/query/blocked.ts`, both `route.ts`, `lib/query/keys.ts`, `test/api-routes.test.ts` | `npm run check` green; both routes answer correctly with and without the cookie |
| 2 | Detection and teardown wired end to end | `route-helpers.ts`, `defineRoute.ts`, `app-api/core.ts`, `users/me/route.ts`, the three sign-in routes, `middleware.ts`, `BlockGate.tsx`, `layout.tsx` | a refused call clears the session, writes the case and lands on `/blocked`; the four auth pages bounce there |
| 3 | Pure logic plus Vitest | `features/account-block/logic/countdown.ts(.test.ts)`, `lib/format/dates.ts(.test.ts)`, `lib/auth/block-case.test.ts` | every acceptance criterion below has a passing case |
| 4 | `TextArea`, then the page and its three cards | `components/ui/TextArea.tsx`, `app/blocked/page.tsx`, `features/account-block/components/*`, `hooks/useBlockCase.ts` | every state in § Behaviour renders at all three widths |

---

## Acceptance criteria

Vitest files: `src/features/account-block/logic/countdown.test.ts`,
`src/lib/auth/block-case.test.ts`, `src/lib/format/dates.test.ts` (extended),
`src/lib/app-api/errors.test.ts` (extended). No iOS test exists to port; each case comes from the rule
it cites.

**Detection (rules 1, 2, 5)**
- [ ] `403` + `caseId` + `ACCOUNT_BANNED` → blocked. *(already passing)*
- [ ] `403` + `caseId` + `DEVICE_BLOCKED` → blocked. *(already passing)*
- [ ] `403` + `caseId` + an unknown code → blocked. *(already passing)*
- [ ] `403` + `caseId` + `BANNED_FROM_CLUB` / `BANNED_FROM_EVENT` → **not** blocked. *(already passing)*
- [ ] `403` with no `caseId`, `403` with an empty `caseId`, and `401` + `caseId` → not blocked.
- [ ] A refused route answer sets `togeda_block` and clears all three session cookies, with the same
      attributes they were set with.
- [ ] A refused answer with no verified session stores the case id without a `userId`.

**The cookie (rules 8–13)**
- [ ] A write merges: a later case id does not blank a stored name or email.
- [ ] An empty-string value never overwrites a stored one.
- [ ] A successful sign-in replaces the cookie with `{ email }` alone — no case, no name, no id.
- [ ] `/api/users/me` writes the identity only when it differs from what the request already carried.
- [ ] Malformed cookie JSON reads as "no case" and the cookie is deleted.
- [ ] A case id longer than 100 characters, or not a string, reads as "no case".

**Countdowns and the appeal (rules 17–23)**
- [ ] `countdownText(300)` → `"5:00"`; `(61)` → `"1:01"`; `(9)` → `"0:09"`; `(0)` → `"0:00"`.
- [ ] `refreshButtonLabel(0)` → `"Refresh status"`; `(125)` → `"Refresh in 2:05"`.
- [ ] `appealButtonLabel({ seconds: 0, sent: false })` → `"Send appeal"`; `{ 0, true }` → `"Send again"`;
      `{ 61, true }` → `"Send again in 1:01"`.
- [ ] `canSendAppeal` is false for `""`, for `"   \n "`, and while seconds > 0; true for `"hi"` at 0.
- [ ] Typing past 4000 characters truncates to exactly 4000.
- [ ] A successful appeal sets the cooldown to 300; a failed one leaves it at 0, so the person can retry
      at once.

**The reason (rule 26)**
- [ ] `reasonNeedsToggle` is false at 320 characters and true at 321.
- [ ] An empty or whitespace-only reason renders no Reason row (rule 28).

**Dates (rule 27)**
- [ ] `formatDateAndTime` of today 09:05 → `"Today, 09:05"`; tomorrow 23:00 → `"Tomorrow, 23:00"`;
      2027-01-02 14:30 → `"02.01.2027, 14:30"`. Fixed clock, fixed time zone.
- [ ] An unparseable date renders no Blocked-until row.

**The page (rules 14–16)**
- [ ] `status: "active"` clears the cookie and navigates to `/`.
- [ ] Any other status, a 404, a 429, a 502 and a thrown call all leave the cookie in place.
- [ ] No cookie → the page redirects to `/`.

---

## QA script (Chrome, run automatically)

**Data needed.** An account the owner is willing to have banned on the **test** backend, and an admin who
can ban and unban it (iOS Settings → Admin → Blocked From App, or `blockUserFromApp`). Everything else
can be reached with a hand-written cookie in dev, but the real 403 needs a real ban. **To ask the owner
for:** which test account to use, and whether to drive the ban from the iOS app or to have them do it.
Nothing destructive runs against production.

`.env` is copied from the main checkout; `BACKEND_URL` points at the test backend.

**Widths:** 390 × 844, 768 × 1024, 1280 × 800.

1. Signed in as the test account, with it **not** banned: open an event page → the Join button behaves as
   before. Nothing about this ticket is visible. *(Regression check: `routeError` now writes cookies.)*
2. Ban the account. Reload the event page → the page renders, then the status read is refused → the
   browser lands on `/blocked`, signed out. Confirm in devtools that `togeda_at`, `togeda_rt` and
   `togeda_uid` are gone and `togeda_block` is there and httpOnly.
3. `/blocked` shows the case number, the Email row, and the Reason the admin typed. A reason over 320
   characters shows "Show more"; expand and collapse it. A reason under 320 shows no toggle.
4. Press **Refresh status** → it reads "Refresh in 5:00" and counts down. Reload the page → the countdown
   is gone (it is per-mount, as on iOS) and the case is re-read without starting a cooldown.
5. Press **Appeal**, type one character, then paste 5000 → the field holds 4000 and the counter says
   "4000 / 4000". Clear it → Send appeal is disabled with a readable reason.
6. Send an appeal → "Sending…", then the green "Appeal submitted at …" notice and "Send again in 5:00".
7. Send a second one inside the cooldown → impossible from the UI; confirm the route refuses a direct
   repeat with 429 after 5 in a minute.
8. Go to `/login`, `/register`, `/verify`, `/forgot-password` → each bounces to `/blocked`.
9. Open `/event/<id>` directly → it still renders (Open question 1's expected behaviour). Note what the
   owner decides here before signing this step off.
10. Unban the account from iOS. Press **Refresh status** → the page leaves to `/` and the person is
    signed out. `togeda_block` is gone. Sign in again → normal.
11. With the case still open, sign in as a **second**, unbanned account in the same browser → no blocked
    page, and `togeda_block` holds only that person's email.
12. Switch the tab away and back → the case is re-read (watch the network panel), with no cooldown change.
13. Go offline → the offline cover sits over the blocked page (Open question 3).

**Keyboard-only pass:** Tab from the top: Show more → Appeal → textarea → Send appeal → Refresh status.
Every stop has a visible ring. Enter activates each button. The appeal result is announced
(`aria-live`), and the error is announced as an alert.

**Console and network after each flow:** no CSP violation, no 4xx or 5xx that is not in the table above,
and no request carrying the case id in a URL or query string.

**Prod check:** `BACKEND_URL=https://api.togeda.net npm run dev` — all three operations are live on prod,
so there is nothing to keep dormant. The check is only that an unbanned person's pages are unchanged.

---

## ROADMAP corrections

Read sceptically, as asked. Of the three things §1.6 says that the source does not bear out, one is a
tooling limit and two are real.

1. **`android-handoff/device-block/` cannot be read from here — but the ROADMAP is not wrong.** The iOS
   repo's `.gitignore` lists `/android-handoff/`, and its `feature-catalog` skill is explicit: "the
   catalog stays local. Never commit it." `git log --all -- android-handoff` over all 181 commits and 10
   branches of the clone is empty, as it should be. So the folder exists on the owner's Mac at
   `/Users/borislavl/Documents/SwiftUI/TogedaTest3/android-handoff/device-block/` and no clone will ever
   have it. **Nothing is missing from this spec because of it:** the skill calls that package "a head
   start" and says "The Swift source still wins", and every view, store, service and view model it
   describes was read here directly. If the owner wants a cross-check on copy or edge cases they can paste
   `01-overview.md`; it is not needed to build. *(The other file the commits mention,
   `DeviceCheck-Backend-Ticket.md`, is genuinely gone — commit `381b469` deleted it.)*
2. **"name and email from the case" is wrong.** `BlockCaseStatusDto` has exactly three fields — `status`,
   `caseDescription`, `blockedUntil`. No name, no email. iOS takes both from the keychain, captured from
   the signed-in user while the session still worked (`UserViewModel.swift:18`). This changes the design
   materially: the identity must be captured *before* the ban, which is why rule 10 exists.
3. **"a note shown when that email differs from the account's" has no reachable state on the web.** It
   guards an iOS device block, where a second person on the same phone meets the first person's case. The
   web has no device block, and a successful sign-in replaces the cookie. Dropped, with the reason
   recorded in § Adaptation decisions; the cookie's shape leaves room for it if B6 ever changes this.

Also worth correcting in passing: §1.6 says `TextArea` was "moved here from 1.1". Confirmed — there is no
`src/components/ui/TextArea.tsx` on this branch, so 1.6 does build it.

And one thing §1.6 gets exactly right, worth saying because it reads like an error: "it leaves only when
the case is **active** again". `active` is the status that means the ban is **lifted**, not that the block
is in force (`BlockedDeviceView.swift:264`: `if result.status == "active" { vm.showBlockSheet = false }`).
Anything else, a failed read included, keeps the person on the page.

---

## What B6 blocks, and what it does not

**B6 is unwritten and unbuilt.** ROADMAP line 119 is a one-line note: "iOS proves the device with
DeviceCheck and Android with Play Integrity. Define what a web client sends, or confirm it's exempt while
`deviceBlocking.enabled` is on." A full write-up is now beside this spec at `B6-BACKEND-TICKET.md`.

**`/blocked` works completely without it.** Both operations it needs — `fetchBlockCase` and `appeal` —
are public, live on prod, and need no device header. A banned person can read their case, read the
moderator's reason, appeal, and watch for the ban being lifted. **Nobody gets stuck anywhere with no way
forward.** The one thing they cannot do is appeal from a browser that has never held the cookie, and the
fix for that is to sign in once, which rewrites it.

**What B6 actually costs, all of it on the enforcement side:**

| Without B6 | Consequence |
|---|---|
| The web sends no `X-Device-Check-Token` | The backend cannot mark the browser, so a banned person can make a new account on the web and carry on. On iOS the device stays marked. |
| `submitDeviceCheckToken` is never called | The backend never learns which browser a banned session came from. |
| The web receives `ACCOUNT_BANNED` only | `DEVICE_BLOCKED` is handled anyway (rule 1), it just cannot arrive. |
| `deviceBlocking.enabled` is read but unused | `getAppConfig()` already exposes it (0.9); the web has no token to suppress. |

So the honest summary: **1.6 gives a banned person the way out that iOS gives them. It does not give
Togeda the device-level enforcement iOS has, and no amount of web code can — only B6 can decide what, if
anything, a browser should send.** The web is the weak door for ban evasion either way; B6 is about
closing it, not about this page.

---

## Decisions taken (owner, 2026-12-08)

The three questions this spec opened were put to the owner before any code was written. All three were
answered, and the build follows the answers.

### 1. How far should the blocked page lock the browser? → **soft lock**

`/blocked` is where a blocked person lands and stays, and the four sign-in pages (`/login`, `/register`,
`/verify`, `/forgot-password`) bounce there, so nobody can loop through sign-in and ejection. Public event
and club pages and the welcome page stay reachable, exactly as they are for any signed-out visitor. A hard
lock was rejected: it would wall off public pages from a *browser* rather than from an account — a shared
family computer included — while a private window undoes it, so it buys no enforcement.

### 2. Should Google sign-in carry the case number? → **yes**

`/api/auth/google` sends the stored case id as `X-Block-Case-Id`, as iOS does, so a repeat attempt stays
on one case number instead of opening a second. It is one optional header on one call that the web
already makes.

### 3. Offline over blocked, or blocked over offline? → **leave the offline cover on top**

An offline blocked person can do nothing on the page — the status read and the appeal both need the
network — and "Check your connection" is what the offline cover already says. When they come back online
the cover lifts and the blocked page is underneath. `OfflineGate` is not taught about the block.

Two copy changes were approved at the same time, both recorded in § Exact copy:

- "Your account can't use Togeda right now…" replaces iOS's "This device…", because the web's block is on
  the account and no browser can be device-blocked (B6).
- the appeal field carries a visible `n / 4000` counter, which iOS has no equivalent for: SwiftUI
  truncates past the limit in silence, and a browser field that stops accepting keystrokes with no
  explanation reads as broken.

Keeping the case id out of every URL stands as specified.

---

## QA results (2026-12-08)

`npm run check` (57 test files, 539 tests) and `npm run build` both pass. Chrome QA ran against a local
stub standing in for the backend, at 390 × 844, 768 × 1024 and 1280 × 800, with a keyboard pass. The app
points at production, so no real case and no real account were touched at any point.

**Reached and correct:** the info card in its loading, loaded, short-reason, long-reason and
failed-read states; the row order (case number → blocked until → email → reason) as iOS lists it;
`Show more` / `Show less` above the 320-character threshold and absent below it; the 4000-character cap
holding against a paste of 4100, with the counter following; a sent appeal and its success line; the
five-minute `Send again in M:SS` and `Refresh in M:SS` countdowns, both ticking from one timer; a refused
appeal showing the backend's own words; a failed read keeping the person on the page with
"Couldn't refresh…"; the case going `active` clearing the cookie and landing the person on `/`, after
which `/login` no longer bounces; the four sign-in pages bouncing to `/blocked` while `/event/…`,
`/club/…`, `/in-app/event?id=…` and `/` stay reachable; same-origin enforcement on the appeal route; and
Tab order with a visible focus ring on every control.

**Found and fixed during QA:**

1. The info card listed reason before email; iOS lists email before reason. Reordered.
2. Opening the appeal form dropped keyboard focus to the document, because the form replaces the button
   that was focused. The field now takes focus when the card mounts.
3. A failed resend hid the "Appeal submitted at …" line from the earlier successful appeal. iOS shows
   both, and now so does the web — a resend that fails must not suggest nothing ever landed.

**Not reached:** the success line and an error banner standing together, which needs a successful appeal
followed by a failed resend five minutes later. The code path is the one iOS has and is the fix above.
Also untested by nature: a real backend ban, which only the backend can set.

**Noted, not a defect:** `/api/blocked/case` is read twice per mount in development. That is React strict
mode double-invoking effects; the production build reads once.

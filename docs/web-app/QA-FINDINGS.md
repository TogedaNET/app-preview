# QA findings — web app

Everything bug-shaped found so far, in one place. Last updated **8 December 2026**.

Covers `feature/web-app` (Stage 0, merged) and the three Stage 1 branches built
on top of it: `web/1.1-auth-pages`, `web/1.3-media`, `web/1.4-places`.

**Provenance matters here, so every entry is marked:**

- **[V]** — verified directly: reproduced, probed, or read in the code.
- **[R]** — reported by a build session, not independently re-checked.

Nothing in this file is a task list. Items that already have a ticket say so.

---

## 1. Was open on 8 December — re-checked 10 December

**This section was written against `feature/web-app` before Stage 1's tickets merged.** Every
code item in it is now fixed, five of them by the tickets that were in flight at the time and one
(1.1) by ticket 1.9's host decision. Two items remain, and both need the backend team.

The original text of each finding is kept as it was written; the state line under each heading is
what is true on `web/1.9-user-profile` today, with the check that established it.

### 1.1 Shared user links point at the backend host · [V]

**FIXED 10 December, in ticket 1.9.** `shareUrl` returns the web's own host for every kind, the
`/in-app/user?id=` rewrite resolves to `/user/<id>`, and the test that pinned the old host now pins
this one. Verified in the browser. The reasoning — iOS's host serves an install page, and the app
opens either host — is in § 12's update and in `ios-port/user-profile/SPEC.md` § D1.

A share link for a person reads
`https://api.togeda.net/in-app/user?id=…` — `api.` is the backend, not the web
app, which lives at `app.togeda.net`. Events and clubs use `app.`, so this looks
specific to user links.

Separately, there is no user page on **any** branch — `master`, `develop` and
`feature/web-app` all have the same eight pages. So the link 404s on both counts.
Ticket **1.9** builds the page; the wrong host is a separate fix and probably
belongs to whoever generates the link, which may be the mobile app or the backend.

### 1.2 Register asks for the browser's location unprompted · [V]

**FIXED by ticket 1.4.** `useCityAutocomplete.ts` no longer exists, nominatim is out of the CSP
and `src/lib/http/csp.test.ts:52` asserts it stays out. The only `getCurrentPosition` left in the
codebase is `features/event-join/hooks/arrival-check.ts`, which is reached from a button press and
says so in its own doc comment.

`features/auth/hooks/useCityAutocomplete.ts` requests geolocation the instant the
register screen mounts, with no user action, and sends the coordinates from the
browser to `nominatim.openstreetmap.org` — a third party that is not ours.

iOS never asks on that screen. Ticket **1.4** deletes this hook and the
OpenStreetMap entry in the CSP, and asks only on a user action. Until 1.4 merges,
this is live behaviour on `feature/web-app`.

### 1.3 City dropdown is mouse-only · [R]

**FIXED by ticket 1.4.** `features/places/components/PlaceSearch.tsx` replaced it with a proper
combobox: `role="listbox"`, `role="option"`, `aria-activedescendant`, and arrow-key walking.

No ARIA roles, no keyboard navigation, no focus ring. Keyboard and screen-reader
users cannot pick a city, which means they cannot register. Fixed inside ticket
**1.4**, since it replaces that component wholesale.

### 1.4 Password validation disagrees with iOS in both directions · [V]

**FIXED by ticket 1.1.** `src/lib/validation/password.ts:18` carries iOS's own set from
`RegistrationView.swift:297` — the backtick is in it, and `"` and `\` are not, so both directions
of the disagreement are gone. The stale `[!@#$&*]` set was corrected in the ROADMAP at the same
time.

The web's current check **accepts** `"` and `\`, which iOS rejects, and
**rejects** a backtick, which iOS accepts. So a password valid on one platform can
be invalid on the other, for the same account.

Related: `ROADMAP.md` specifies the special-character set as `[!@#$&*]`. That set
comes from `ChangePasswordView.swift:250`, which belongs to ticket **1.10** and has
been stale since 2024. Register and confirm-forgot-password both use a much wider
set added in January 2025. Ticket **1.1** ports the wide set and corrects the
roadmap.

### 1.5 Login parrots Cognito's raw error text · [R]

**FIXED by ticket 1.1.** `features/auth/logic/cognito-errors.ts` answers both
`NotAuthorizedException` and `UserNotFoundException` with "Incorrect email or password", so the
reply no longer reveals whether an address has an account.

A "no such user" answer currently surfaces Cognito's own wording, which tells an
anonymous visitor whether an email address has an account. Ticket **1.1** replaces
it with "Incorrect email or password".

### 1.6 Email-updates box starts ticked · [R]

**FIXED by ticket 1.1.** `RegisterForm.tsx:28` is `useState(false)`. The choice is then carried
in an httpOnly cookie rather than in the onboarding body, which `answers.test.ts:181` asserts.

It should start unticked — consent has to be given, not withdrawn. Fixed in ticket
**1.1**.

### 1.7 Credentials in query strings — 18 parameters, not one · [V, backend]

**STILL OPEN — the backend team's to fix.** Nothing on our side can move it: the parameters are
in the backend's own contract. Written up for them in `BACKEND-ASKS.md` and § 4 of
`STAGE-1-REPORT.md`.

**Widened on 8 December.** This entry first recorded one endpoint. A sweep of the
whole spec, rather than the sign-in endpoints alone, found **18 sensitive parameters
across 18 endpoints, every one `in: query`.** The full table, with severities and
the fix, is in `BACKEND-ASKS.md` §1. The ones that matter:

| Endpoint | In the URL |
|---|---|
| `POST /users/changePassword` | `prevPassword`, `newPassword` |
| `POST /cognito/login` | `email`, `password` |
| `POST /cognito/confirmForgotPassword` | `userEmail`, `newPassword`, `confirmationCode` |
| `POST /cognito/refreshToken` | `refreshToken` |
| `POST /cognito/appleSignIn` | `appleIdToken` |
| `POST /cognito/googleSignIn` | `googleIdToken` |
| `POST /cognito/confirmSignUp` | `confirmationCode` |

`changePassword` is the worst and was missed the first time. It is confirmed in
**shipping iOS code**, not only in the spec — `TogedaTest3/Services/APIClient.swift:446`
passes both passwords as `query:`. The generated client is doing exactly what the
spec says.

**The web is nearly clear, but not clear.** `src/lib/auth/cognito.ts` talks to AWS
Cognito directly with JSON bodies, so browser passwords, reset codes and refresh
tokens never touch a URL. But `src/lib/api/services/cognito.ts:11` calls
`POST /cognito/googleSignIn?googleIdToken=…`, putting a live Google identity token —
good for about an hour — into the backend's access logs on **every Google sign-in on
the web today**. Ticket 1.2 will add `appleSignIn` alongside it.

So this is not purely a mobile problem to hand off. Two rows of it are ours.

Backend ticket **B7** covers `login` and `refreshToken` only; on this evidence it
needs to grow. Noted for the owner to raise.

### 1.8 Cognito cannot distinguish a wrong password from a disabled account · [V]

**STILL OPEN — needs a Cognito setting, not code.** We deliberately answer "Incorrect email or
password" for both (see 1.5), which is the right behaviour for an anonymous visitor; the cost is
that a disabled account gets no explanation. Resolving it properly needs the pool's configuration,
which is the owner's to change.

Cognito answers `NotAuthorizedException` for both, so only the human-readable
message string tells them apart. Ticket 1.1 matches on that string, commented and
pointing at B7, because the alternative is telling disabled users their password is
wrong and sending them into a reset loop they can never finish. The match will
break silently if Amazon rewords the message; the degradation is back to
"Incorrect email or password".

---

## 2. Fixed during the 1.3 review — recorded so they are not re-introduced

A fresh-eyes pass over the `web/1.3-media` diff raised these; all were verified by
the build session before being fixed. **[R]** throughout — I have not re-read the
patches.

**Security**

- `/api/uploads/presign` validated the backend's signed URL with
  `startsWith("https://<bucket>.s3.")`, which **passes `…s3.evil.com`**. Now uses
  host equality.
- `/api/uploads/presign` accepted any content type, so a PNG could land in a bucket
  labelled `.jpeg`. Now JPEG only.
- `/api/media/photo` buffered the entire response body **before** applying its 10 MB
  cap, and had no timeout. Now stops at the cap and gives up after 10 s.

**Correctness**

- `useUpload` reported nothing at all in development: its `live` ref was cleared by
  the effect cleanup and never restored, and React Strict Mode runs
  setup → cleanup → setup, so every `setItems` was skipped under `npm run dev` and
  `retry()` could never find a failure.
- `useUpload`'s failure state had no consumer, so the retry rule was unbuilt UI.
- Removing a card in the batch review moved the selection even when a different card
  was removed; iOS follows the card by id.
- Tapping a card only selected it, where iOS opens that card's cropper — which is
  what the hint underneath it promises.
- Encode failures were silent and ended in an unhandled rejection.
- The viewer flashed the next photo undecoded for one frame when paging.
- A bad file in a multi-pick showed an error the spec says to swallow.

**Design system**

- Touch targets were 32 px and 28 px where the spec mandates 44 px.
- End-of-row menu items were dropped instead of disabled.
- Copy fix: "Only 1 more photo fit."

**Checked and deliberately left** (reasons in `ios-port/media/SPEC.md`): an
unaborted download on close, the strict `?download=` value, no re-entrancy guard on
`start()`, and drag-and-drop, which stays untestable here — though it now sets
`dataTransfer` data and calls `preventDefault()`, which Safari and Firefox need.

---

## 3. Configuration problems, not code

### 3.1 Places API (New) is not enabled on the Maps key · [V]

```
POST https://places.googleapis.com/v1/places:autocomplete
→ 403 PERMISSION_DENIED, reason ACCESS_DENIED, service places.googleapis.com
```

The checked-in code used the **legacy** Places classes, which Google has closed to
new customers. Ticket 1.4 moves to Places API (New); the API still has to be
enabled on the project.

### 3.2 The Maps key cannot be used from a server at all · [V]

```
GET https://maps.googleapis.com/maps/api/geocode/json
→ REQUEST_DENIED — "API keys with referer restrictions cannot be used with this API"
```

The key in `.env` (`NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, ending `…Tj-Mo`) is
website-restricted. Since ticket 1.4 moved the lookups server-side, that key can
never serve them. A **second** key is needed — Application restrictions: None, API
restrictions: Places API (New) and Geocoding — kept server-side only and read from
`GOOGLE_MAPS_SERVER_KEY`. The existing key stays referrer-locked for the browser map
in ticket 2.7.

No daily quota caps are set on any of these APIs. Autocomplete is billed per
request, so the cap is the only thing standing between a leaked key and a real bill.

### 3.3 Git has no identity on this machine · [V]

`user.name` and `user.email` are both unset, so commits get an address invented from
the login and hostname:

| Commit | Branch | Author |
|---|---|---|
| `7cf3df4` (1.3) | `web/1.3-media` | `Togeda Dev <togedadev@Togedas-MacBook-Air.local>` |
| `bfcb244` (1.1) | `web/1.1-auth-pages` | `BorislavBL <borkolorinkov@gmail.com>` |

The first address is not routable, so GitHub would show that commit as belonging to
nobody. The second attributes the work to someone who did not write it. Neither is
pushed, so both are still amendable.

### 3.4 Git worktrees do not inherit `.env` · [V]

`.env` is gitignored, so a new worktree starts without it. This has already caused
two wrong diagnoses:

- The 1.1 worktree has **no** `.env`, which produced the claim that "the `.env`
  Cognito client id doesn't exist in its user pool". It does — probing Cognito
  returns `NotAuthorizedException — Client … is configured with secret but
  SECRET_HASH was not received`, an answer only a client that exists can give.
- The 1.4 worktree has a **placeholder** `.env` the session wrote itself, with
  `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` and `GOOGLE_MAPS_SERVER_KEY` both empty strings.
  That is part of why its live lookups answer 503.

Worth a line in `START-HERE.md`: copy `.env` into every new worktree before
concluding anything about credentials.

---

## 4. False alarms — recorded so nobody chases them again

- **Signed-out visits to `/settings`, `/profile` and `/map` return 200.** Deliberate.
  `src/middleware.ts` has `const SIGNED_IN_PATHS: readonly string[] = []` with the
  comment "None yet." Gated from ticket 1.1 onward. **[V]**
- **A page appeared not to scroll.** The screenshot had raced the render;
  `docScrollTop` was 1000. **[V]**
- **The test backend looked unreachable** — a 12 s timeout on 3 December. On
  re-probe it answered `/v3/api-docs` with 200 in 0.5 s. It is up, HTTP only (443
  closed), 218 paths against ~219 in the checked-in production spec. **[V]**
- **A console 400 during the signed-in sweep** was `POST /api/auth/login` — a failed
  sign-in attempt, not a defect. **[V]**
- **The two Google API 403s are not network-related.** Both came back as well-formed
  application-level responses from Google's own servers, identical across two
  probes. A provider block produces a timeout or a TLS error, not a structured
  permission denial. **[V]**
- **Two "Join" buttons on a club page at once** on phones — the in-flow one under the
  title and a second in the pinned bottom bar. Intentional: `ClubActions.tsx:106`
  describes it as "the mobile bar pinned to the bottom", it is `md:hidden`, and there
  is no scroll-reveal logic anywhere in the slice. Tablet and desktop show one. **[V]**
- **The Get-the-app banner looked like it ignored its cookie.** It doesn't —
  `togeda_app_banner_hidden` is written on Close, survives a reload, and the banner
  stays gone. The first attempt simply missed the X. **[V]**
- **`'unsafe-eval'` in the CSP** is added only in development, for React
  (`src/lib/http/csp.ts:46`). Production does not carry it. **[V]**

---

## 5. Still untested, and what each needs

| Area | Blocked by |
|---|---|
| Upload over the wire, retry, cancel | A test backend account |
| Photo picker, cropper, batch review | A **fresh registration** — an existing account never reaches that step |
| Paging the image viewer between photos | An event or club with 3+ photos; the two real ones have exactly one each |
| Join sheet, ticket checkout, tiers sheet, tier manager | A throwaway account — joining or paying on a real account is a real action |
| City autocomplete end to end | Places API (New) enabled, plus a server-side key |
| Password sign-in, register, verify on 1.1 | Its worktree's missing `.env` |

**What has been verified signed in** (8 December, `web/1.3-media`): the session
itself (`/api/users/me` → 200), the app shell and navigation on desktop and at
375 × 812, and the full-screen image viewer — it opens as a proper dialog with a
counter and Close and Download controls, and Escape closes it. Every other
signed-in destination is a "coming to the web" placeholder: feed, search,
notifications, map, chats, profile. Settings has a working Log out and nothing else.

**What was verified signed out** (3 December, `feature/web-app`, 419 tests green):
routing, redirects, 404s, security headers, metadata and layouts at 375 × 812,
768 × 1024 and 1280 × 800. No bugs found; zero console or server errors.

---

## 6. Full re-sweep, 8 December — everything from Stage 0 to now

Run against `web/1.3-media` (Stage 0 plus ticket 1.3), signed in, deliberately
aimed at paths nobody had exercised yet. `npm run check`: **57 files, 547 tests,
exit 0**. **No new bugs found.** What was checked, all passing:

**Routing**

- Legacy `/event?id=` and `/club?id=` → **308** to the path URL, old `id` dropped.
- `/in-app/event?id=` and `/in-app/club?id=` render **in place**, 200, no redirect.
- `/event/` → 308 normalisation.
- 404, never 500, for: unknown event, club and user ids; an unknown route; an
  unknown `/api` path; and a valid id with a trailing space.

**Security**

- Cross-site `POST` to `/api` → **403, before routing** (it does not even reach the
  404). The CSRF check runs where it should.
- `GET /api/users/me` with no cookie → **401**.
- Headers: HSTS 2 years with `includeSubDomains`, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin`, and a `Permissions-Policy`
  that limits geolocation to `self` and payment to `self` plus Stripe.
- `Cache-Control: no-store, must-revalidate` on pages, `private, no-store` on `/api`.
- CSP: a fresh nonce per response, `strict-dynamic`, `frame-ancestors 'none'`,
  `object-src 'none'`, `base-uri` and `form-action` `'self'`.

**Public contract**

- `robots.txt`, `sitemap.xml`, `manifest.webmanifest` and `favicon.ico` all 200 with
  the right content types.
- Event metadata complete: title, description, canonical at `app.togeda.net`, full
  Open Graph and Twitter card, `og:image` from the correct S3 bucket.

**Layout and interaction**

- Phone tab bar at 375, icon rail at 768, labelled sidebar at 1280.
- Get-the-app banner: Close writes its cookie, the banner stays gone across reloads.
- `?store=1` opens the store sheet with club-specific copy ("Download the free app to
  join this club") and strips the flag from the URL.
- Keyboard: the first Tab lands on a **visible** "Skip to content"; navigation links
  carry a `focus-visible` ring.
- The 1.3 image viewer: opens as a real `dialog`, shows a counter, has Close and
  Download, and Escape closes it.

**Not covered by this sweep:** the viewer's Download button (it writes a file), Log
out (it would end the owner's session), and everything in §5 above.

---

## 7. Ticket 1.1 (auth pages), first run — 8 December

Until today nothing on `web/1.1-auth-pages` had ever been executed, because its
worktree had no `.env` (§3.4). With the file copied in, the branch runs.
**No bugs found.** `npm run check`: **55 files, 499 tests, exit 0**.

**Open redirect — closed, and verified three ways. [V]**

`returnTo` is the classic way a sign-in page becomes an open redirect. Here it is
guarded in `src/lib/links/returnTo.ts`, which rejects anything not starting with a
single `/`, checks the value **both raw and URL-decoded**, bars control characters
and backslashes, and finally resolves the value against a dummy origin and requires
the origin to survive. Its unit tests cover 14 hostile inputs including
`javascript:`, `/%0d%0aSet-Cookie:x`, `/%2F%2Fevil.com` and `/\evil.com`.

Checked live against the running branch, signed in:

| `returnTo` | Landed on |
|---|---|
| `/event/e61b5b13…` | `/event/e61b5b13…` |
| `https://evil.example/steal` | `/` |
| `//evil.example` | `/` |

Both sides are guarded: `signed-in-redirect.ts:15` on the server,
`AuthFlowProvider.tsx:71` on the client. Nothing hostile reaches an `href` or a form
`action` — the raw value does appear in the page's RSC payload, which is Next
serializing the URL and not a defect.

**Everything else that passed**

- All four pages — `/login`, `/register`, `/verify`, `/forgot-password` — return 200
  with correct titles and **`noindex`** on every one.
- Cross-site `POST /api/auth/login` → **403**.
- **The rate limits are real, not just declared.** `/api/auth/password/check` allowed
  exactly 3 attempts then returned `429`. This matters: the decision to keep iOS's
  "there's no account with that email" wording (§1 of the ticket's spec) rests
  entirely on that 3/min guard existing.
- All eight `/api/auth/*` routes carry a rate limit and `forwardMessage: false`, so
  Cognito's own error text can never reach a person.
- `/verify` with no parameters, and with a malformed email, both render 200 rather
  than erroring.
- Visiting `/login` while signed in redirects away, as intended.
- The password rules (§1.4) are ported correctly: the wide 2025 set is in
  `src/lib/validation/password.ts`, documented with the iOS file and line numbers and
  the commit that replaced the stale one. It includes a backtick and excludes `"` and
  `\`, matching iOS.

**Not covered:** the forms themselves — filling them in needs a signed-out browser,
and cookies on `localhost` are shared across ports, so the owner's session from the
other dev server applies here too. Signing out to test would end their real session.
A real registration is also off the table: this branch points at the production
backend, so it would create a real account.

**Two setup notes for anyone making a worktree**

- Copy `.env` in first. It is gitignored, so it never follows.
- Do **not** symlink `node_modules` from another worktree. Turbopack refuses it with
  `Symlink node_modules is invalid, it points out of the filesystem root` and the dev
  server dies at startup. Run `npm install`, or share nothing.

---

## 8. Caught at the spec stage — 8 December (1.5 and 1.6)

These are not bugs in code that exists. They are bugs that would have shipped if the
two specs had been written straight from the iOS source without checking it against
what the backend actually returns. Recorded because each one is the kind that only
becomes visible after it has hurt somebody.

**8.1 — An appeal would have arrived anonymous.** [V]

Ticket 1.6 (account block) was going to capture nothing about the person before
showing them `/blocked`. `BlockCaseStatusDto` in `openapi/openapi.yaml` carries only
three fields: the status, the reason, and the blocked-until date. No name, no email,
no user id. Signing a blocked person out is the correct behaviour, but the moment it
happens the browser no longer knows who they were — so a support appeal would reach
the team with a case number and nothing to attach it to.

*Fix, now in the 1.6 spec:* read and keep the display name and email **before** the
block takes effect, while the session is still readable. Order matters here; doing it
afterwards is impossible rather than merely harder.

**8.2 — A notice nobody could ever have seen.** [V]

1.6 also planned an "email mismatch" notice ported from iOS. On iOS it guards a
*device* block, where one phone can hold several accounts and the ban is on the
hardware. The web has no device identity at all — the block is on the account — so
the condition it checks can never be true. It was dropped rather than built.

**8.3 — A pre-filled name that would fail the form it pre-fills.** [V]

Ticket 1.5 (onboarding) takes the name Apple hands over on first sign-in and
pre-fills step 1 with it. Apple sometimes sends a single character, an initial, or a
string of punctuation. Step 1's own validation demands at least 3 characters of
letters, so the pre-fill would have dropped the user onto a form that was already
invalid, with no way to tell why — the field looks filled in.

*Fix, now in the 1.5 spec:* require 3+ letter characters before pre-filling; below
that, leave the field empty and let them type it.

**8.4 — Two tickets would have written the same two files.** [V]

1.2 (Apple sign-in) and 1.5 (onboarding) both need `logic/apple-name.ts` and
`server/apple-name.ts`. 1.2 is blocked on backend ticket B1 and may sit unbuilt for
months, so 1.5 writes them, to 1.2's acceptance criteria, under the cookie name
`togeda_apple_name` (`__Host-` prefixed in production). Noted here as well as in the
shared note, because the failure mode is silent: whoever eventually builds 1.2 writes
a second copy, and the two drift.

**Why these are in a QA document.** Three of the four were found by reading the
OpenAPI spec and the iOS source side by side, not by running anything. A browser pass
would have found 8.1 only by banning a real account, and 8.2 and 8.4 not at all.

---

## 9. Code audit, 8 December — came back clean

Checked deliberately because each one would be serious if wrong. None was.

**9.1 Photo uploads (`/api/uploads/presign`).** The thing to break here is the
object key or the bucket, and neither is reachable:

- `bucketName` is `z.enum(PHOTO_BUCKET_NAMES)` — a real three-name allow-list, not a
  string check.
- `keyName` is **not accepted from the browser at all**; the route makes it with
  `newPhotoKey(crypto.randomUUID())`, so a caller cannot choose where an object lands
  or overwrite one whose name it guessed.
- The backend's signed URL is re-checked with `isBucketUrl`, which compares **hosts
  for equality**, not by prefix or substring. `togeda-post-photos.s3.evil.com` and
  `https://evil.com/?x=togeda-post-photos.s3.eu-central-1.amazonaws.com` both fail.
- JPEG is enforced twice: the claimed `Content-Type` **and** the file's first bytes.
- The signed URL never reaches the browser; the server does the PUT.

So the `keyName` query parameter in §1.7's table is not a web exposure — we never
send a browser-supplied one.

**9.2 Web password/refresh path.** Confirmed the web does not use the backend's
`/cognito/login`, `/cognito/refreshToken`, `/cognito/confirmSignUp` or
`/cognito/confirmForgotPassword`. It calls AWS Cognito directly with JSON bodies
(`src/lib/auth/cognito.ts`, `InitiateAuth`, `SignUp`, `ConfirmSignUp`,
`ResendConfirmationCode`). This is what keeps browser credentials out of URLs, and
it is worth not "simplifying" later without reading §1.7 first.

---

## 10. Found by ticket 1.10 — 8 December

Two of these are live defects in code that already existed, not in 1.10's own work.

### 10.1 The `(main)` route group let signed-out visitors in · [V]

`/settings` rendered **in full to a stranger**. Nothing in the `(main)` group checked
for a session; the shell hid the navigation for signed-out visitors but no page
enforced anything. It had not mattered until now because no `(main)` page showed a
person's own data — settings is the first.

Fixed in 1.10 with `requireSettingsSession()`, called at the top of every settings
page. **Tickets 1.7, 1.8 and 1.9 all need the same guard** and were told so while
still in flight; 1.7 is the one that matters most, since a profile page shows photos,
city, occupation, friends and badges.

Worth keeping in mind for every later stage: the app shell hiding the navigation is
not access control.

### 10.2 `usePagedList` showed the empty state for a failure · [V]

A first page that failed to load rendered the list's **empty** state. 1.10 saw
"No blocked users yet!" when the request had actually died, which reads as "you have
none" rather than "this is broken" — so nobody retries, and it reaches support as
missing data.

Fixed with a `loadFailed` flag and tests in `src/lib/query/paged-list.ts`. This hook
is shared, so this affected every paged list in the app and will affect Stage 2's
feeds most of all.

### 10.3 Six things the ROADMAP had wrong · [V]

Found by reading the Swift source against the spec rather than trusting the plan:

- Privacy is two radio groups and a Save button, not toggles — so the `Switch`
  primitive built in 1.1 still has **no caller** anywhere in the app.
- The saved list is a grid of event cards, not rows.
- iOS composes a support block for deletion feedback rather than sending the raw note.
- `hasPaidPosts` is checked when the button is pressed, and returns the **string**
  `"true"`.
- The off-platform link guard does not apply to Togeda's own links.
- The iOS source path has no `View/` level.

### 10.4 Two iOS bugs deliberately not ported · [V]

Behaviour is normally copied from iOS exactly. These two were not, and both are
commented in the code and recorded in the ticket spec:

- An inverted "must be different" warning on the change-password screen.
- An uncaught feedback call during account deletion that silently aborts the whole
  deletion.

Porting a bug faithfully is still shipping a bug. Flagged for the iOS team.

---

## 11. The placeholder `.env` — root cause of most "unverified" above · [V]

**Found 8 December, late.** This is the single biggest reason so much of Stage 1 is
marked unverified, and it is a configuration problem, not a code defect.

`/Users/togedadev/Documents/app-preview/.env` — the main checkout's — has
**placeholder values** for `COGNITO_CLIENT_ID`, `COGNITO_CLIENT_SECRET` and
`COGNITO_SERVICE_USERNAME`. Only `COGNITO_USER_POOL_ID` is real. The same placeholder
file is in **all seven worktrees**, because each ticket was told to copy it from there.

Two consequences, both of which were mistaken for other things:

**1. Nobody can sign in locally, in any worktree.** `/api/auth/login` fails with
`ResourceNotFoundException` — "User pool client placeholder-client-id does not
exist" — before any account is touched. So no ticket could run signed-in QA, whatever
it tried. Ticket 1.7 was asked to get the owner to sign in and correctly worked out
that it was impossible.

**2. The public event and club pages answer 500 locally.** They use the service
account, which cannot authenticate either. Confirmed by a differential test — the
same dummy event id, two dev servers:

| Server | `.env` | `/event/<dummy id>` |
|---|---|---|
| port 3000 | real Cognito values | **404** — reached the backend, no such event |
| port 3002 | placeholders | **500** — could not authenticate at all |

So the 500 is entirely the credentials. **There is no bug in the event or club pages**
and nobody should go looking for one.

**Where the real values are.** A `.env` with real Cognito values exists only inside
the temporary folder belonging to the review session that found this. That folder is
deleted when its session is deleted. **If nothing is done, those credentials are lost
and the main checkout keeps its placeholders.**

**The fix** is to put real values into `/Users/togedadev/Documents/app-preview/.env`,
after which every worktree that copies from it works, sign-in works, the public pages
stop erroring, and the signed-in QA that every Stage 1 ticket had to skip becomes
possible. This is also a prerequisite for the test backend and test accounts asked
for in `STAGE-1-REPORT.md` §6 — those cannot help while the client credentials are
placeholders.

## 12. Found by the Stage 1 integration merge — 10 December

The merge of 1.5, 1.6, 1.7 and 1.10 onto `feature/web-app` (branch
`web/stage-1-integration`, head `3ec05d3`). `npm run check` and `npm run build` both exit
0; 82 test files, 907 tests pass. One real bug and two notes came out of it.

### 12.1 `/settings/privacy` has no sign-in gate · ticket 1.10 · **pre-existing** · FIXED 10 December

A signed-out visitor gets the whole User Privacy screen — both radio groups, the Save
button — instead of being sent to sign in. Verified in the browser: the page renders while
the header simultaneously shows "Log in".

`src/app/(main)/settings/privacy/page.tsx` calls `getSettingsUser()` and falls back to
`{ events: "everyone", clubs: "everyone" }` when it returns null, but it never calls
`requireSettingsSession()`. Every one of its five siblings does:

```text
/settings                   307 -> /login?returnTo=%2Fsettings
/settings/password          307 -> /login?returnTo=%2Fsettings%2Fpassword
/settings/privacy           200          <- no gate
/settings/blocked           307 -> /login?returnTo=%2Fsettings%2Fblocked
/settings/saved             307 -> /login?returnTo=%2Fsettings%2Fsaved
/settings/wallet            307 -> /login?returnTo=%2Fsettings%2Fwallet
```

The `(main)` layout does not turn anyone away either — by design, per 1.10's own comment:
it swaps the navigation for a slim bar and nothing more. So there is no gate at all.

Confirmed identical on `claude/1-10-settings-1e2c1b`, so the merge did not cause it. Left
unfixed on purpose: changing a ticket's behaviour inside a merge commit is what makes a
merge impossible to review. It wants its own one-line change —
`await requireSettingsSession("/settings/privacy");` — before Stage 1 closes.

Not a data leak: the radios show defaults, not anyone's real settings, and `PATCH
/api/users/me/privacy` still refuses with 401. It breaks the CLAUDE.md rule that
signed-out visitors see only event pages, club pages and `/`.

**Fixed** on `web/1.9-user-profile`: `await requireSettingsSession("/settings/privacy")` as the
page's first line. Verified signed out — `307 -> /login?returnTo=%2Fsettings%2Fprivacy`, which
makes all seven settings routes behave alike.

### 12.2 `/settings/delete-account` bounces twice when signed out · minor · FIXED 10 December

`307 -> /settings`, which then `307 -> /login?returnTo=%2Fsettings`. It ends in the right
place, but the `returnTo` has been lost along the way: after signing in you land on
`/settings`, not back on the page you asked for. Every other settings route keeps its own
`returnTo`.

**Fixed** on `web/1.9-user-profile`. The page had only the "we can't identify you" fallback, which
sent a signed-out visitor to `/settings` and let *that* page gate them, throwing away the path they
asked for. `requireSettingsSession("/settings/delete-account")` now runs first, and the null
fallback below it keeps its own job: somebody who is signed in but whose profile can't be read has
no phrase to type, so Settings really is where they belong. Verified signed out — one hop,
`307 -> /login?returnTo=%2Fsettings%2Fdelete-account`.

### 12.3 Two files git auto-merged into a broken state, with no conflict marker · FIXED in the merge

Worth recording because "no conflicts" was not the same as "correct", and only `tsc`
caught it:

- `src/components/ui/Icon.tsx` — `briefcase`, `cake` and `user` each ended up defined
  twice. Identical path data on both sides, so git merged happily and TypeScript failed
  with "An object literal cannot have multiple properties with the same name".
- `src/lib/format/dates.ts` — `sameDay` defined twice, identical logic, different clause
  order. "Duplicate function implementation".

Both only appeared after the *other* conflicts in the same files were resolved, which is
why the first typecheck pass hid them. Run `tsc` after every merge, not just at the end.

### 12.4 The paging parameter names disagree between tickets · STILL OPEN · not a bug

`src/lib/app-api/users.ts` now carries two paging helpers because the routes behind them
take different parameter names: the profile's lists (1.7) read `pageNumber`/`pageSize`,
settings' lists (1.10) read `page`/`size`. Both are each route's own contract, so the merge
kept both exactly (`pageParams` and `pagePath`) rather than picking one and breaking four
routes. One convention would be better, as its own change.

**Re-checked 10 December and deliberately left alone.** Nothing is broken: each helper matches the
contract of the routes it calls, and both are covered. Unifying them means changing the query
parameters of four shipped routes and the clients that call them — a cross-ticket rename with no
user-visible effect, which does not belong on a feature branch waiting for QA. Worth doing as its
own change once Stage 1 is merged, and worth doing before Stage 2 adds more paged lists on a third
convention.

## 13. Found by re-reading ticket 1.8 — 10 December

Not from QA: 1.8's screen still has not been opened by anyone. This came from re-reading the code
after it was committed (`22b523b`).

### 13.1 Removing every photo on Edit Profile put them back · ticket 1.8 · FIXED

`usePhotoSlots` published an empty URL list in two unrelated situations: nobody has picked
anything, and an upload is still outstanding. `resolveOrder` distinguishes them — `{ ok: true,
urls: [] }` against `{ ok: false }` — and the hook threw that apart away, keeping only the list.

`EditProfileForm` then guarded its draft with `if (photos.urls.length > 0)`, which is right for the
second case (don't overwrite good photos with a half-finished upload) and wrong for the first. So
somebody who deleted all of their photos and pressed Save got the old photos written back, and the
"You must have at least one photo." rule never fired, because the draft still held them.

Reachable from the screen as shipped: the picker has a remove control on every filled slot.

**Fixed** on `web/1.9-user-profile`: the hook now also returns `ready` (`resolveOrder`'s `ok`), and
the form waits on that instead of on the length. False before the picker has reported anything and
while an upload is in flight — both cases where the previous value is the safer one — and true for
a settled empty list, which now reaches the draft and trips the rule.

Onboarding's `PhotosStep` does the same job inline and is **not** affected: it writes the resolved
list through with no keep-the-old guard, and there are no existing photos there to put back.

Not covered by a test. The pure part (`resolveOrder`) already distinguishes the two cases and is
tested; the collapse was in the React hook, and this repo has no DOM test library
(`vitest.config.ts` runs `environment: "node"`), so there is no way to render the hook and assert
on it. It wants one line in the signed-in QA pass: delete every photo, and check Save refuses.

## 14. Found by the fresh-eyes review of 1.9 — 10 December

A review agent was given the spec, the whole diff, the Swift source and the repo's web rules. Ten
findings, all verified against the files before anything changed, all real, all fixed. The full
account is in `ios-port/user-profile/SPEC.md` § The fresh-eyes review; recorded here because three
of them are the kind this file exists to collect.

### 14.1 A shared query key crashed the feature's normal path · **the review's whole value**

The profile's Events and Clubs strips (a plain query, `{ items, listCount, lastPage }`) and the two
full list pages (an infinite query, `{ pages, pageParams }`) used **the same cache keys**. Whichever
mounted second was handed the other's data, and TanStack reads `pages.length` while constructing the
infinite observer — so clicking **View All** threw during render, and going back threw again.
`refetchOnMount: false` guaranteed the stale shape was the one the observer saw.

Reproduced against the repo's own `@tanstack/query-core`, in both directions.

Worth dwelling on: `check` and `build` were both green, 1016 tests passed, and the routes and gates
had all been verified in the browser. The one thing never done was clicking through the screen
signed in — and that is exactly where the crash was. A green suite is not a tested feature.

Fixed with distinct `userEventsPaged`/`userClubsPaged` keys, still under `user(id)` so one
invalidation clears strips and lists together. `src/lib/query/keys.test.ts` holds four tests against
it, including that one person's invalidation does not reach another's.

### 14.2 Three social handles reached strangers as live links · and the spec was wrong, not just the code

iOS passes one flag, `showInstagram: isCurrentUser || isFriend`, and `AboutTab.swift` gates
**Instagram, TikTok, X and LinkedIn** on it, blurring each and killing its link for a non-friend.
The web stripped only Instagram, so a stranger got three clickable off-platform handles.

The spec said "Every other handle is public", and a test named "keeps the other handles for
everyone" asserted the wrong behaviour — so the mistake was written down twice and defended once.
Both corrected along with the code. The lesson is the cheap one: a flag's name is not its contract,
and `showInstagram` gates four things.

### 14.3 `/api/users/[userId]/stats` answered for a blocked owner

It was the only one of the seven new routes that never called `getPublicProfile`. A viewer who typed
the address got the friends, likes, no-shows and **mutual friends** of someone who had blocked them.
The screen never asks — covered profiles render a placeholder — which is precisely why the gate
could not live in the screen. Now refused with 403, as `/badges` already was.


## 15. Where every finding stands — 10 December

A full pass over this file, so nothing is carried as "open" that isn't, and nothing is carried as
done that isn't.

### Fixed, and verified

| | What | Fixed by |
|---|---|---|
| 1.1 | Shared profile links pointed at the backend host | ticket 1.9, today |
| 1.2 | Register asked for the browser's location unprompted | ticket 1.4 |
| 1.3 | City dropdown was mouse-only, so keyboard users couldn't register | ticket 1.4 |
| 1.4 | Password rules disagreed with iOS in both directions | ticket 1.1 |
| 1.5 | Login repeated Cognito's wording, revealing whether an address had an account | ticket 1.1 |
| 1.6 | Email-updates box started ticked | ticket 1.1 |
| 10.1–10.4 | The `(main)` group let signed-out visitors in, and three others | ticket 1.10 |
| 12.1 | `/settings/privacy` had no sign-in gate | today |
| 12.2 | `/settings/delete-account` lost its `returnTo` | today |
| 12.3 | Two files git auto-merged into a state only `tsc` caught | in the merge |
| 13.1 | Deleting every photo on Edit Profile put them back | today |
| 14.1 | A shared query key crashed the profile's View All | today |
| 14.2 | Three social handles reached strangers as live links | today |
| 14.3 | The stats route answered for a blocked owner | today |
| + 7 more | The rest of the 1.9 review's ten findings | today |

### Still open, and whose they are

| | What | Whose |
|---|---|---|
| 1.7 | 18 credentials carried in query strings | **the backend team** — in their own contract, nothing here can move it |
| 1.8 | Cognito can't tell a wrong password from a disabled account | **a Cognito setting** — we answer safely either way; the explanation is the cost |
| 12.4 | Two paging conventions across 1.7 and 1.10 | **ours, but not a bug** — a cross-ticket rename, better done after Stage 1 merges |

### Not a finding, but the real outstanding work

**Nothing on 1.8 or 1.9 has been used by a person.** Both tickets' logic is tested and their routes,
gates and redirects are verified in the browser, but every screen behind the sign-in gate is
unseen. 14.1 is what that costs: a crash on the most ordinary path through the feature, sitting
behind 1016 passing tests and a clean build. It needs two test accounts and one pass.

## 16. Owed from the B4 and B5 backend reviews — 10 December

Noted for later, not fixed. Full context and evidence:
[`BACKEND-REVIEW-2026-12-10.md`](BACKEND-REVIEW-2026-12-10.md).

### 16.1 · We told the backend team something untrue about our own client · open

`BACKEND-ASKS.md:196` says "the web reports itself as `IOS`, which is what it does today".
True for `/app/config`; **false for `addBasicInfo`**, where we send no `deviceType` at all
(`src/features/onboarding/logic/answers.ts:133-134`, asserted by `answers.test.ts:182`).

The backend team wrote their reply around our sentence, so their step 4 — "switch
`addBasicInfo` from `IOS` to `WEB`" — describes an edit that has no starting point. Fix the
line, and expect `answers.test.ts:182` to need updating if we ever do send `deviceType`.

### 16.2 · The same stale `B4` note · open

`src/lib/config/README.md:11` carries the "no `WEB` yet" note. `WEB` shipped to production
on 2026-12-09, so the note is now wrong. `src/lib/config/app-config.ts:107-109` carries the
same note and is the one their reply cites.

### 16.3 · ROADMAP and the B5 ticket disagree on where the Stripe link opens · open

`ROADMAP.md:815` says the onboarding link opens in the **same** tab; the B5 ticket says a
**new** tab, with the wallet re-checking when it regains focus. New tab matches iOS, which
leaves to Safari and re-checks on `didBecomeActiveNotification`. Decide when 5.1 is built.

### 16.4 · 5.1 must handle the Stripe return parameters · open, blocks nothing yet

Once the `WEB` return URL reaches production, Stripe will send people to
`/settings/wallet?stripe=return` and `?stripe=refresh`. Nothing reads those today, and
`/settings/wallet` is still an `AppOnlyState` placeholder, so no one can be stranded yet —
but a 5.1 that ignores the parameter ships a dead end on a payout flow.

The pieces already exist: `refetchOnWindowFocus: true` (`src/lib/query/client.ts:45`) and a
`visibilitychange` precedent (`src/features/account-block/hooks/useBlockCase.ts:89`).

### Not ours, and the reason this file can't close it

The B5 ownership check — whether one person can request another's Stripe onboarding link —
is **unverified and only the backend team can answer it**. A stranger's `stripeAccountId` is
readable from their profile (`openapi.yaml:19610` on `UserInfoDto`, returned by
`GET /users/{userId}`), and the link is a bearer credential to their payout setup. It is
step 5 of their own test plan. Our side does not leak the id (`user.test.ts:74`).

## 17. Found by the Stage 1 integration sweep — 11 December

The first exercise of 1.7, 1.8, 1.9 and 1.10 **together**, after the fast-forward onto
`web/stage-1-integration` (`1253bd2`). Signed out only — no test account exists yet, so
nothing behind the sign-in gate was reached.

### What was checked, and passed

- 12 own-data pages (`/profile`, `/profile/edit`, `/profile/edit/birthday`, `/onboarding`
  and the eight `/settings/*`) all 307 to `/login` with their own `returnTo`.
- 5 other-people pages (`/user/[id]` and its events, clubs, friends, reviews) likewise.
- 10 `/api/users/*` routes all 401 signed out, the `me` group and the `[userId]` group alike.
- A cross-origin POST to `/api/users/[id]/friendship` is refused 403 by the CSRF guard.
- Legacy `/event?id=` and `/club?id=` 308 to the path URLs, dropping the old `id`.
- The share-link rewrites resolve: `/in-app/user?id=` reaches the profile (1.9's new entry),
  `/in-app/event?id=` and `/in-app/club?id=` reach their pages and render the in-shell 404
  for an id that does not exist, rather than a bare one.
- **Zero server errors** across the whole sweep, and zero console errors on `/`, `/login`
  and `/register`.
- The signed-out shell is correct at 375 and 1280: the slim bar, no navigation, no overflow.

### 17.1 · Three stub pages are reachable signed out · open, not yet a bug

`/messages`, `/map` and `/search` answer **200** to a signed-out visitor. `CLAUDE.md` says
signed-out visitors see event and club pages and `/`, and that everything else needs
sign-in.

Nothing leaks today: all three are `AppOnlyState` stubs with no backend call and no user
data, so there is nothing to protect yet. It is recorded because of what happens next.

**This is the exact shape of finding 12.1.** `/settings/privacy` sat at 200 signed out
while it was harmless, and became a real exposure the moment 1.10 put real data on it. The
`(main)` layout only swaps the navigation for a slim bar — it turns nobody away — so each
page must guard itself with `requireSession(path)`.

The three tickets that fill these pages must add the guard as part of that work:

| Stub | Filled by |
|---|---|
| `/search` | 2.6 Search |
| `/map` | 2.7 Map |
| `/messages` | 7.2 Chats |

### Still the real outstanding work

**Nothing behind the sign-in gate has been used by a person.** This sweep raises the
confidence that the gates, routes and links are right; it says nothing about whether the
screens behind them work. 1.8 and 1.9 in particular have never been opened by a signed-in
account. That still needs two test accounts and one pass.

## 20 · What integrating 2.2 and 2.6 turned up — 19 December

**20.1 · Two tickets built the same module.** 2.2 and 2.6 each wrote `src/lib/storage/local.ts`
from the same brief — same `togeda.` prefix, same try/catch-and-zod shape, different function
names — and each wired its own clear into `SessionProvider`. Neither was wrong; both specs
called for safe localStorage and neither could see the other. **Whenever two parallel tickets
are told "wrap every localStorage access", expect one module per ticket.** The next stage should
name the owner of a shared `lib/` module in the brief, the way `Icon.tsx` is now called out.

**20.2 · A duplicated clear that git did not flag.** `SessionProvider.tsx` auto-merged
*cleanly* into calling both `forgetThisPerson()` and `clearViewerStorage()` in `endLocally`.
There was no conflict, no test failure and no type error — storage was simply cleared twice.
Only reading the merged file showed it. A clean auto-merge of a file both branches edited is
not evidence that the result is right.

**20.3 · `next lint`'s cache keeps phantom errors after a parse error is fixed.** The first
check run had a real parse error in `keys.ts` (see 20.4). Every run after the fix reported three
`no-unsafe-member-access` errors in `src/lib/query/search.ts`, a file that was never broken,
saying `searchKeys` "cannot be resolved". `tsc` was clean, and `npx eslint src/` reported zero
errors; only `next lint` disagreed. `rm -rf .next tsconfig.tsbuildinfo node_modules/.cache`
cleared it. **A lint error that names a file the change never touched, and that plain `eslint`
cannot reproduce, is a stale cache — clear it before hunting the code.**

**20.4 · A conflict region can cut an object or a function in half.** Resolving `keys.ts` by
stripping the markers left `placeKeys` without its closing brace, because the shared `};` after
the region belonged to `searchKeys`. The same shape of hazard hit `posts.ts` twice on the Stage
3 branch (`hideOrRevealPost`, then `unbanUser`). **Where both sides of a conflict end mid-block,
rebuild the region; never just pick a side or drop the markers.**
## 18 · Found by integrating Stages 2 and 3 — 18 December

Both stages were merged onto their integration branches and swept end to end against a
stand-in backend replaying a captured real event. Everything below was found by the merge
or the sweep, not by any single ticket.

**18.1 · `Icon.tsx` is a standing merge hazard.** It happened twice in one afternoon:
2.1 and 2.7 both added `viewfinder-circle`, and 3.1 and 3.3 both added
`ellipsis-horizontal`. Git auto-merges a flat object literal happily, producing a
duplicate key that only `tsc` rejects (TS1117) — no conflict markers, no test failure
until the type-check. Both pairs of paths were byte-identical, so both resolutions were
simply deleting the second entry. **Any future ticket that adds an icon will hit this
whenever a sibling adds the same one.** Worth either splitting the map by domain or
asserting uniqueness in a test.

**18.2 · Two tickets wrote `TopBar`'s `actions` on the same pages.** 2.4 put the share
button on the event and club pages; 2.5 put the options menu there. Both were right, and
`actions` already renders inside a flex row, so both now sit in it — share first, overflow
menu last.

**18.3 · `hideOrRevealPost` was cut in half by a merge.** 3.3 added the join-request and
co-host operations at the same point in `posts.ts` where 3.1 had added
`hideOrRevealPost`, and the three-way merge split the function across the conflict
boundary. Rebuilt whole. A conflict that lands mid-function is worth reading carefully
rather than resolving by picking a side.

**18.4 · Hide exists twice, once per stage.** `/api/events/[eventId]/hide` is on the
Stage 2 branch (from 2.5) and on the Stage 3 branch (from 3.1), built independently.
**They are still both there** — the stages have not been combined. Whoever combines them
keeps one route and folds 2.5's Report row into 3.1's `EventTopBarActions`. 3.1's
`3.1-event-page-findings.md` has the detail, including a portal trap 2.5's version shares.

**18.5 · Finding 17.1 is half closed.** 2.7 gated `/map`, which now answers 307 to
`/login` signed out. `/search` and `/messages` still answer 200 signed out; `/search`
belongs to the unbuilt 2.6, `/messages` to Stage 7.

**18.6 · `given()` holds up on real data.** The captured event has
`"maximumPeople": null`, the exact shape that drew "3/null" before 2.1's fix. The
integrated event page renders "Participants 40 + 36", and the visible text of the whole
page contains no `null`, `undefined`, `NaN` or `Invalid Date`.

**18.7 · Signed-out gating is complete on both integrations.** Eleven own-data pages and
3.3's three people screens all answer 307 to `/login` with the right `returnTo`; every
read route answers 401; and all eight of 3.3's destructive per-person routes answer 401
without a session and 403 cross-origin, with the CSRF guard firing before auth. Legacy
`/event?id=` and `/club?id=` still answer 308 to the path URLs.

**18.8 · Not a bug:** the dev log's `App config kept its last values: config failed with
status 404` is ticket 0.9's fail-safe falling back to iOS's bundled list when `/app/config`
is absent. It is the designed behaviour, and the page renders without it.

**Still untested:** everything signed in against the real backend, since there is still no
test account; and the map's tiles, pins and clustering, because the Maps browser key
refuses localhost origins (2.7's blocker).

## 19 · Fixed after the integration sweep — 18 December

**19.1 · An account block on `start-or-end` left `/blocked` empty.** `POST
/api/events/[eventId]/start-or-end` is the only route in the app that answers `routeError`
itself, so its fallback can name the action ("Couldn't start the event" / "Couldn't stop
the event"). Every other route reaches `routeError` through `defineRoute`, which always
passes `blockedBy`. This one passed none, so `recordBlockCase` never ran and the session
was never cleared: a host blocked while starting or ending their event got a plain error,
kept a live session, and `/blocked` had no case to show. Found while ticket 3.4 read the
ban handling. **Fixed** by passing `blockedBy` from the handler's own `req.cookies` and
verified session user. Any future route that answers `routeError` by hand needs the same.

**19.2 · 17.1 and 18.5 are closed.** `/search` and `/messages` now call
`requireSession()`, as `/map` has since 2.7. Verified signed out on both integration
branches: all three answer 307 to `/login` with the right `returnTo`, while `/`, `/login`,
`/register` and a public event page still answer 200. Ticket 2.6 replaces the search page
and keeps the guard.

**19.3 · Dead code left alone, deliberately.** `mapSrc` and `mapSrcBlurred` in
`src/app/(main)/club/[clubId]/page.tsx` are orphaned — 2.7 replaced the OpenStreetMap
embed with the real map. Nothing here orphaned them, so per the working rules they are
reported rather than deleted. They are the only new lint warnings on the Stage 2
integration.

## 21 · Stage 3 closed — 19 December

**21.1 · Three routes trust the backend for host-only, and nobody has confirmed it.**
`PATCH /api/events/[eventId]/chat-permissions` (3.5), `POST /api/events/[eventId]/start-or-end`
(3.1) and `DELETE /api/events/[eventId]` (3.1) each carry a comment saying the backend checks
that the caller owns the event, and none has a gate of its own. That follows CLAUDE.md's rule —
the UI may hide an action, but the backend decides — and the prod spec does document a **403
Forbidden** on `updateChatPermission`, which is what a non-host should get.

The 403 in the spec is **not** evidence, as an earlier note here implied: 238 of the spec's 242
operations carry the identical response set, `getAllPosts` included, so it is generator
boilerplate and says nothing about any one endpoint.

Confirming it empirically needs a signed-in **non-host** call, and there is no test account —
the `verify-jwt` QA patch only fools our own middleware, and the real backend would refuse a
forged token. So this cannot be settled from here; it needs two test accounts or a word from
whoever owns the backend.

**Gated anyway (19 December), and `features/events/server/host-gate.ts` is the gate.** Delete
and start/stop are **owner only** — iOS gates both on `isOwner` alone
(`EventJoinRules.swift:199`), and a co-host falls through to the ordinary participant path, so a
stricter or looser gate would both be wrong. Chat permissions reuses 3.5's
`managesChatPermissions`, so the server and the ⋯ menu cannot disagree. A refusal is 404.

Proven at runtime against a stub that answered **200 to every write**, so only the gate could
refuse: a non-owner got 404 from all three and **the backend received no write at all**, the
owner got 200 from all three and the writes arrived, and a co-host got 404 from delete.

This protects our `/api` only — the backend stays reachable by the iOS app and by anyone holding
a token — so the backend's own check still matters and 21.1 stays open until someone confirms
it.

**21.2 · The last conflict of the stage never came.** 3.5 expected `Menu.tsx`'s `ITEM` constant
to collide with 2.5 and 3.1. It did not: both were already in the branch it was cut from, so its
`MenuItem.tone` landed on top of them. **A ticket cut from the integration branch, rather than
from the stage's base, mostly merges clean** — which is the argument for integrating as each
ticket lands instead of at the end of a stage.

## 22 · The bug sweep after Stage 3 — 20 December

**22.1 · `POST /api/events/[eventId]/hide` threw away the backend's answer and always said it
worked.** The route called `hideOrRevealPost` and returned `NextResponse.json<SuccessResponse>({
success: true })` without looking at what came back — and `SuccessResponse` is `{ success: true }`,
the literal, so the type made the mistake structural rather than catching it. The spec answers this
operation with `SuccessDto`, whose `success` is an ordinary boolean, so a 200 may well carry
`false`. Both callers (`EventTopBarActions`, `HiddenEventCover`) checked only `answer.ok`, so a
refused hide raised the hidden cover over an event that was still in the feed, and a refused undo
left the cover up with no way to tell.

iOS acts only on a true answer (`EventView.swift:623, 296`). **2.5 built the same route on the
Stage 2 branch and got this right** — it forwards `result.success` and `useHideEvent` checks it —
so the two branches disagreed on the same file, and the one with the event page had the bug.

Fixed here: `HideEventResponse = { success: boolean }`, the route forwards the flag, and both
callers move the cover only on a true answer. Proven against a stub answering `success: false` to
`isHide=true` and `success: true` to the undo: the route now answers `{"success":false}` where it
used to answer `{"success":true}`.

**22.2 · Four shared files where Stage 3's version silently drops what Stage 2 needs.** Both stages
were cut from the same base and both changed 30 of the same files. In four of them, taking Stage 3's
side at merge time would delete working Stage 2 behaviour, and nothing would fail to compile:

| File | Stage 2 has | Stage 3 has | A merge must |
|---|---|---|---|
| `lib/query/paged-list.ts` | `duplicatePage`, which `useFeeds` reads twice — `TRENDING` reorders events between pages, so a whole page of repeats is normal and the feed must chase the next one (2.1) | `total`, for the banned list's "N banned" (3.4) | keep **both** fields |
| `features/event-join/hooks/prepare.ts` | a nullable overload, so a feed card — which has only an id — gets `null` instead of a sheet built from nothing (2.1) | the non-null signature only | keep the overload |
| `components/ui/RadioGroup.tsx` | `{id, label}` options, an error line, a hideable legend (2.5) | generic `T`, `labels`/`descriptions` records, `disabled` (3.5) | one component covering both |
| `app/api/events/[eventId]/hide/route.ts` | the correct flag forwarding | 22.1, now fixed | keep either, they now agree |

`paged-list.ts` and `prepare.ts` are the dangerous pair: both are a **silent loss of behaviour**, in
the class that `local.ts` (20.1) and the duplicated storage clear (20.2) already belong to. Three
occurrences now, so it is the stage-integration failure mode, not bad luck: **when two tickets touch
one shared file, the second one's merge needs the first one's callers read, not just a clean
`git merge`.**

**22.3 · `/notifications` is the last signed-in page that does not turn a visitor away.** Every other
destination in `(main)` now redirects — `/search`, `/messages`, `/profile`, `/settings/*`, the event
and club sub-pages all answer 307 to `/login?returnTo=…`. `/notifications` answers 200 with its
"coming to the web" stub on both stage branches. It shows no data, so nothing leaks today; the point
is that **6.2 will build on a page that has no guard**, which is how 17.1 happened. One line of
`requireSession("/notifications")` closes it, and it belongs to whichever ticket next touches that
file.

**22.4 · The lint cache ghost is reproducible.** 20.3 recorded that `next lint` keeps reporting
"cannot be resolved" errors after the real parse error is fixed. It happened again here, from a
genuine missing import in `lib/app-api/events.ts`: after the import was added, `tsc --noEmit` and
plain `eslint` on the two files were both clean while `npm run check` still failed on them.
`rm -rf .next tsconfig.tsbuildinfo node_modules/.cache` cleared it. **Treat a `next lint` error that
`npx eslint <file>` does not reproduce as a stale cache, not as a real finding.**

## 24 · The QA pass over Stages 2 ⊕ 3 merged — 28 December

The first run of the two stages as one app, on `web/stage-23-integration`. No new
defect in the merged code. Two things are worth recording.

### 24.1 Four of Stage 3's tickets cannot be reached from the web at all — owner

**3.3 (join requests, waitlist, no-shows), 3.4 (bans and its "N banned" count),
3.5 (chat permissions) and the host half of 3.1 are host-only**, and this account
hosts nothing. Event creation is still a "coming to the web" stub (5.x), so there
is no way to make a hosted event from the browser. Their guards are right — a
non-host gets **404 "This event has slipped away"**, not a 403, so the page never
confirms the event exists or that you are not its host — but the screens behind
them have never been drawn with real data.

`total`, the field kept in `pagedListState` through the merge, is read only by
`BannedList`, so it is in the same position: its unit tests pass and nothing
exercises it on screen.

**To close this the owner creates one event in the iOS app** on the test backend,
on this account, with a second account asking to join. That one event unlocks all
four at once.

### 24.2 The off-platform link guard has no data to act on

None of the test backend's event descriptions contains a URL, so the amber
flagged-link treatment and its warning sheet were never drawn. The rule itself
has its 95 ported cases and they pass. An event whose description carries a link
would settle it.

### What the pass did confirm

- the venue guard holds, and **no venue coordinates reach the page**: on an
  ask-to-join event the HTML has no `latitude` or `address` key, and the only
  coordinates in it are the viewer's own Sofia, from their session;
- Hide → the "Hidden Event!" cover → Undo, both answers 200, the event back in
  the feed afterwards;
- Report, Share via and Hide in one menu, which is the 2.5 row folded into 3.1's;
- "Add to calendar" back on the event page after 3.1's rewrite had orphaned it;
- Privacy and the event chat-permissions form through the one merged `RadioGroup`;
- the two null fixes from the Stage 1 base survive: the map side list and Saved
  Events draw counts, not "14/null";
- the console, over the whole pass, carries nothing but `RefererNotAllowedMapError`.
## 23 · The `success` flag, measured — 20 December

Ticket 4.1 found `POST /api/clubs/[clubId]/join` ending in a hardcoded `{ success: true }`, the same
shape as 22.1, and asked whoever closes Stage 4 to fix it. It is worth more than a one-line fix,
because the pattern is systemic and the interesting part is **which instances matter**.

**The count.** 34 route handlers answer `{ success: true }` while calling a backend operation whose
200 is `SuccessDto` — a schema whose `success` is an ordinary boolean. Every one of them tells the
browser the action worked without reading what came back. The list is reproducible: map each
route's `api.<tag>.<fn>()` call to the `unwrap("<operationId>", …)` in `src/lib/api/services/`, then
look that operationId's 200 schema up in `openapi/openapi.yaml`.

**The contract allowing `false` is not evidence that `false` happens** — that was the mistake 21.1
made with the boilerplate 403. iOS is the evidence, and it is specific: `APIClient` unwraps the flag
with `processResponse { try $0.ok.body.json.success }` into a `Bool?` in **80** functions, and the
view layer then branches on it with `if response { … }`. A flag that were always true would not be
worth 80 unwraps.

But only about **11** of those 80 have a call site that actually branches on the result.
`hideorRevealEvent` is one of them, with two call sites — `EventView.swift:620-626` for the hide and
`:296-300` for the undo — which is what makes 22.1 a real bug and not a theoretical one.

**So the actionable set is small.** Of the 11, these have a web route today that ignores the flag:

| Route | Operation | iOS branches in |
|---|---|---|
| `events/[eventId]/no-shows/route.ts` | `applyNoShows` | the no-show sheet |
| `users/[userId]/block/route.ts` | `blockUser` | the block action |
| `users/me/delete/route.ts` | `deleteUser` | delete account |
| `events/[eventId]/participants/[userId]/status/route.ts` | `updateParticipantLocationStatus` | arrival status |

The rest of the 11 are not reachable here: `giveUserRole` and `sendEmailToUser` are staff tools,
`editMessage`, `patchGroupChat` and `leaveGroupPostClubChatRoom` wait for Stage 7, and `report` is
2.5's, on the Stage 2 branch.

**Club join is not in that set.** iOS's `joinClub` unwraps the flag and its caller does *not* branch
on it, so the web matches iOS today. 4.1 is right that it is the same shape, and right that it is
mild: the page's own re-read puts the button back to **Join**, so a refused join reads as a button
that did nothing rather than as a wrong state. Worth fixing with the four above, not before them.

**Where the fix belongs.** All 34 routes are on the Stage 1 base, so they are identical on all four
stage branches. Fixing them on one stage branch would make 22.2's divergence problem worse — four
copies of a shared file, diverging. **This is a pass to run once on the Stage 1 base, before the
stages are combined**, not a repair to fold into a club ticket.

## 25 · The QA pass over all four stages merged — 28 December

The whole app in one tree for the first time, on `web/stage-234-integration`.
Two defects found and fixed, both on real data, neither caused by the merge.

### 25.1 About Me drew "null cm" — fixed

`profile/logic/about` guarded the height with `height !== undefined`, and the
backend sends an explicit null for a height nobody set. The sixth screen to meet
this and the first where a person could simply read it off the page. Fixed with
`given`, with the null case its test file never had.

The same sweep found `expiration` copied the same way in `clubs/logic/people`
and `events/logic/participant-row`. The spec marks it optional in both join
request DTOs, and a null reaching `daysLeftLabel` reads as **"0 days left"** — a
request that looks like it expires today when it has no expiry at all. Both sit
on host-only screens the web cannot reach yet, so that pair is reasoned from the
spec rather than seen. Fixed and tested alongside.

Everything else the sweep turned up reads a type a shaper has already cleaned.
`participant-tickets` is the clearest: `participant-row` drops a null
`arrivedQuantity` before it ever arrives, so `=== undefined` there is right.

### 25.2 One real title broke the phone layout — fixed

"Нова година 2027 (Прага,Будапеща,Букурещ,Белград,Истанбул)" writes its commas
without spaces, so the bracketed half is one unbreakable 40-character word. The
page titles were `overflow-wrap: normal`, so at 390 px it ran 190 px past the
viewport and **took the whole document with it** — the entire event page scrolled
sideways, not just the heading. `break-words` on both page titles; the club page
shares the class and is fixed with it.

Worth noting what this says about the test data: every other title in it happens
to contain spaces, which is why three stages of QA never saw this.

### What the pass confirmed

- the club page at 4.1's parity, with 2.5's Report folded into its menu;
- the members list paging to **exactly 95 rows, 95 unique**, matching the club's
  own count, which exercises the `pagedListState` rebuilt in the 2⊕3 merge;
- 4.4's events grid and 4.3's memberships empty state;
- the event page still carrying Add to calendar and its three-row menu;
- phone, tablet and desktop widths: the icon rail at 768, the tab bar at 390, no
  horizontal scroll anywhere after 25.2;
- keyboard: Enter opens the club menu onto its first item, Escape closes it and
  returns focus to the trigger, and the focus ring is plainly visible;
- every `/api` call 200, and the console carries nothing but
  `RefererNotAllowedMapError`.

### Still unreachable

Everything in 24.1 stands: the host-only screens (3.3, 3.4, 3.5, and now 4.2's
club requests and the `expiration` fix above) need one event, and one club, that
this account owns. Event creation is still a stub on the web.

## 26 · The host-only screens, at last — 28 December

The owner let me create one event and one club as them on the test backend, both
named "test", and delete them after. Both are gone; what they showed is below.
No defect found on any of these screens.

### What the host side actually draws

- **the event page as its host**: Delete the Event, the edit pencil, a Go To Chat
  pill, and **Participants 1/2** — the cap drawn, and no "1/null";
- **the ⋯ as the owner: Share via alone.** No Report, no Hide. That is `menuRows`
  refusing to let anyone report their own, and it is the other half of the Report
  row folded in when Stages 2 and 3 met: the row is there for a stranger and
  absent for the owner, on both the event and the club;
- **Event Join Requests**, **Banned**, **club Join Requests** and **club Banned**:
  all four reachable for the host, each with its own empty state, where a
  non-host gets the 404 from finding 24.1;
- **the club as its owner**: Joined and Invite, the create-event +, the chat pill
  and the edit pencil — `canCreateEvent`, `showsChat` and `canEditClub` together;
- **delete**: the sheet warns "This can't be undone", shows the event's own card,
  and the page falls through to its designed not-found afterwards. The club has
  no delete screen on the web (no ticket owns one yet), so that one went through
  a temporary route.
- **My Memberships stays empty** for a club you own with no tiers, because it
  reads `/clubs/my-subscriptions`. The empty-state copy ("Clubs you've joined
  will show up here…") overstates that, but it is iOS's own line, verbatim
  (`MyMembershipsView.swift:95-97`), so the web is right to keep it.

### 26.1 Two fields the spec calls optional that the backend demands

Creating an event through the typed client, with a body the spec accepts:

- **`images`** — spec `minItems: 0`, backend `@NotEmpty`. An event with no photo
  is rejected.
- **`toDate`** — spec optional, backend required, and both dates are
  `@FutureOrPresent`.

These matter for whoever builds **5.x create event**: the form must require a
photo and an end date, and must not offer a past one. They also mean the web
cannot make an event that has already ended.

### 26.2 Chat permissions (3.5) is still undrawn, and cannot be reached today

The page is right to 404: `managesChatPermissions` wants an **ended** event that
**has a chat room**. But an ended event cannot be created — the backend refuses
past dates — and the host's Start/Stop button only appears on an event with **no**
`fromDate`, which the backend also refuses (`toDate` required). So the only way
in is an event that genuinely ends while someone watches, or one iOS made.

Its `RadioGroup` is not unverified for that: the same merged component is drawn
and exercised on `/settings/privacy`. What is unverified is this page.

### Still open

A populated request row, and with it the `expiration` fix from 25.1, still needs
a **second** account to ask to join. One account cannot request to join its own
club.

## 27 · A link holding a `)` arrives broken from the phone — 28 December

Found while building **5.3** (the description editor), which writes the markdown
the reader already parses.

### 27.1 The reader's parser stops a link's address at the first `)`

`describeText` reads a markdown target as `[^)\s]+` — everything up to the first
closing bracket. So `[Map](https://example.com/a(b)c)` reaches a reader as a link
to `https://example.com/a(b`, with `c)` left behind as plain text. iOS's
`attributedDescription` does the same: its `markdownLinkParseRegex` ends the
target at `)` too. Neither platform escapes the bracket when it writes one, and
`)` is legal in a URL path (RFC 3986 § 2.2 — Wikipedia and Maps both produce
them).

**5.3 closes half of it.** `markdownLink` now writes `)` as `%29`, which is the
same character to every server, so a link **named on the web** survives. A link
the **phone** wrote, or one already stored, still breaks — on both platforms,
exactly as it does today. Nothing regressed; the hole simply did not get smaller
for existing text.

Fixing the other half means changing the reader's target pattern to balance
brackets, which changes how every stored description is parsed, on a file that
Stage 3 shares. That is its own ticket, with its own test corpus, and the owner
decides whether it is worth one. **5.3 deliberately left the reader alone.**

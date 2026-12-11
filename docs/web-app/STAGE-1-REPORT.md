# Togeda web app — Stage 1 progress report

**8 December 2026.** Branch `feature/web-app`. Nothing in this report has been
pushed to GitHub; all work is committed locally on ticket branches.

---

## 1. Summary

Togeda is being rebuilt as a browser app at `app.togeda.net` — the same product as
the iOS app, sharing the same backend and the same OpenAPI contract. Stage 0, the
foundation, was finished and merged before this period. **Stage 1 covers accounts and
profiles: ten tickets.**

| Ticket | What it is | State |
|---|---|---|
| 1.1 Auth pages | `/login`, `/register`, `/verify`, `/forgot-password` | **committed** |
| 1.2 Apple sign-in | Sign in with Apple | **blocked on the backend** |
| 1.3 Media pipeline | photo picker, cropper, uploads, image viewer | **committed** |
| 1.4 Places | city and venue search | **committed** |
| 1.5 Onboarding | the eight steps a new account answers | **committed** |
| 1.6 Account block | `/blocked` and the appeal flow | **committed** |
| 1.7 My profile | the `/profile` tab | in progress |
| 1.8 Edit profile | `/profile/edit` | queued behind 1.7 |
| 1.9 User profile | other people's profiles, friendships | queued behind 1.7 |
| 1.10 Settings | settings menu and five sub-pages | in progress |

**Five of ten are complete and verified. Two are being built. Two are queued behind
1.7 because they share its components. One is blocked on work only the backend team
can do.**

Stage 2 (discovery) can begin while 1.2 waits.

---

## 2. What was completed, with evidence

Each ticket is a separate branch and a single commit. Figures below are from the
commits themselves, not estimates.

| Ticket | Branch | Commit | Size |
|---|---|---|---|
| 1.1 | `web/1.1-auth-pages` | `bfcb244` | — |
| 1.3 | `web/1.3-media` | `7cf3df4` | — |
| 1.4 | `web/1.4-places` | `937fc74` | — |
| 1.5 | `claude/1-5-onboarding-97ec95` | `99b571a` | 54 files, +2,936 / −703 |
| 1.6 | `claude/1-6-account-block-8bee7e` | `a36c587` | 39 files, +1,506 / −30 |

**1.5's branch is the de facto integration branch.** It is the only branch that
contains 1.1, 1.3, 1.4 and its own work together; the others each sit on a single
parent. The overlap between those tickets was resolved there and the resolution was
mechanical — no behavioural judgement calls. Whoever closes the stage should start
from that branch.

### Verification standard applied

Every completed ticket had to pass, before being accepted:

1. `npm run check` — OpenAPI spec and generated types in sync, ESLint, TypeScript
   strict, then the full Vitest suite.
2. `npm run build` — a production build.
3. A browser pass at three widths (390×844 phone, 768×1024 tablet, 1280×800 desktop)
   **plus a keyboard-only pass**.

The suite grew from 499 tests at the start of Stage 1 to **758 on the integration
branch**. Logic ported from iOS carries the iOS unit tests, re-expressed in Vitest
with the same inputs and outputs; where iOS has no test for a rule, each case cites
the Swift file and line it came from.

**Independently re-run on 8 December** on the integration branch (`99b571a`), rather
than taken from the build reports:

```
Test Files  72 passed (72)
     Tests  758 passed (758)
```

`npm run check` exits 0 — spec/type sync, ESLint, TypeScript strict and the full
suite. **0 errors, 13 warnings.** Ten are `next/no-img-element`, raised on photos
served from our S3 buckets, which are not run through `next/image` on purpose. The
other three are dead identifiers (`mapSrc`, `mapSrcBlurred`, an unused `ReactNode`
import) and should be removed when the stage is merged — the project's own standard
is that lint warnings get fixed, and these three have not been.

### What was deliberately not verified, and why

This is listed plainly rather than buried, because two gaps are real.

- **The onboarding submit path (1.5).** Verifying it end to end would have meant
  registering a real account against the production backend. It was not done. The
  flow is unit-tested and was walked through signed-out; the success path is
  unconfirmed.
- **Live city lookups (1.4, and step 4 of 1.5).** These need a Google Maps server
  key that does not exist yet (see §6). The code was confirmed to produce the correct
  error state, then stubbed so the steps after it could be tested.
- **Anything that writes to a real account.** The app points at the production
  backend throughout. No test created, edited or deleted real data.

---

## 3. Defects found and fixed during this work

Seven defects were found by the browser and keyboard passes on 1.5 and 1.6 and fixed
before commit. The ones with user impact:

**Accessibility — would have shipped as unusable:**

- Keyboard focus was dropped onto the document between onboarding steps, so Tab
  restarted at the page header on every step. That alone made the eight-step sign-up
  impossible to complete without a mouse.
- The gender step's buttons carried `role="radio"` but did not respond to arrow keys.
  They are now native radio inputs behind the drawn buttons, so grouping, arrow keys
  and "1 of 2" announcements come from the browser rather than being re-implemented.
- The city dropdown in the old register screen was mouse-only — no roles, no keyboard
  navigation, no focus ring. Keyboard and screen-reader users could not register at
  all. Replaced wholesale in 1.4.

**Correctness:**

- Returning to the photo step showed an empty grid although the uploads were still
  held, so it read as having lost the person's photos.
- On narrow screens the interests list scrolled underneath a semi-transparent sticky
  button instead of behind an opaque bar.

**Privacy:**

- The register screen requested the browser's geolocation the instant it mounted,
  with no user action, and sent the coordinates to `nominatim.openstreetmap.org`, a
  third party that is not ours. iOS never asks on that screen. Removed in 1.4, along
  with that third-party origin.
- The email-updates checkbox started ticked. Consent has to be given, not withdrawn.
  Fixed in 1.1.

**Information disclosure:**

- The login screen surfaced Cognito's raw error text, which told an anonymous visitor
  whether an email address had an account. Replaced with "Incorrect email or
  password".

A further four defects were caught at the design stage, before any code existed. The
most serious: the account-block flow was going to sign a banned person out *before*
capturing their name or email, and the backend's block record carries only a status,
a reason and a date. Every support appeal would have arrived with a case number and
no way to identify who sent it. The order was reversed so identity is captured while
the session is still readable.

A full log of every finding, including the ones that turned out to be false alarms,
is in `docs/web-app/QA-FINDINGS.md`.

---

## 4. Security finding: credentials in URL query strings

**This is the most important item in this report, and it is not a web problem.** It
affects the iOS and Android apps in production today.

The backend accepts passwords, tokens and confirmation codes as **URL query
parameters** rather than in request bodies. A sweep of the whole production OpenAPI
spec found **18 such parameters across 18 endpoints**. The most serious:

| Endpoint | In the URL |
|---|---|
| `POST /users/changePassword` | `prevPassword`, `newPassword` |
| `POST /cognito/login` | `email`, `password` |
| `POST /cognito/confirmForgotPassword` | `userEmail`, `newPassword`, `confirmationCode` |
| `POST /cognito/refreshToken` | `refreshToken` |
| `POST /cognito/appleSignIn` | `appleIdToken` |
| `POST /cognito/googleSignIn` | `googleIdToken` |
| `POST /cognito/confirmSignUp` | `confirmationCode` |

**Why it matters.** A URL is recorded in places a request body is not: web server and
application access logs, load balancer and proxy logs, APM traces, and error
reporting. TLS protects the URL in transit but not once it reaches a server that logs
it. The practical result is that every sign-in and every password change from the
mobile apps writes a working credential into our logs in plain text.

**This is confirmed in shipping code, not inferred from the spec.** In the iOS
repository, `TogedaTest3/Services/APIClient.swift:446`:

```swift
let response = try await client.changePassword(
    .init(query: .init(prevPassword: old, newPassword: new)))
```

The generated Swift client is faithfully doing what the spec describes.

**Where the web stands.** The web app sends passwords, reset codes and refresh tokens
straight to AWS Cognito in JSON bodies, bypassing these endpoints, so no browser
credential reaches a URL. That was a deliberate workaround and it has a cost: **we
lose the backend's ban checks at sign-in**, so a banned account gets a working web
session and is only stopped on its next request.

One exposure does remain on the web: `POST /cognito/googleSignIn?googleIdToken=…`
puts a live Google identity token, valid about an hour, into the access log on every
Google sign-in. Ticket 1.2 will add the Apple equivalent. Ticket 1.10 is being built
to route around `changePassword` the same way sign-in does.

**The ask.** Backend ticket B7 already exists but covers only `login` and
`refreshToken`. It should be widened to at least `changePassword`,
`confirmForgotPassword`, `confirmSignUp` and the two third-party sign-ins. Accepting
these parameters in a JSON body is the whole fix; headers already work that way on
the same endpoints.

**How to verify a fix:** sign in and change a password from a client, then search the
access log for the password. It should not be there.

---

## 5. What we need from the backend team

Worst first. The full write-up, with reproduction detail, is in
`docs/web-app/BACKEND-ASKS.md`.

| # | Ask | Effect today | Blocks |
|---|---|---|---|
| **B7+** | Accept credentials in request bodies, not URLs (§4) | credentials in production logs | nothing, but it is the largest risk |
| **B1** | Accept Apple identity tokens issued to a web client | Apple-only users cannot sign in on the web | **ticket 1.2 entirely** |
| **B6** | A device-blocking story for browsers | blocked users on the web | part of 1.6 (worked around) |
| **B4** | A `WEB` value for the device type | web sign-ups are recorded as the wrong platform | nothing visible |

**B1 is the only hard blocker in Stage 1.** Its specification and a ready-to-hand
backend ticket are written and waiting in `docs/web-app/ticket-1.2/`. 1.2 is specified
in full; it cannot be built until the backend accepts a web-issued Apple token and an
Apple Services ID exists.

B6 and B4 are not blockers. 1.6 shipped without B6 by making the block an account
block rather than a device block, which is the correct behaviour for a browser
anyway: no browser has a device identity, and a private window would defeat a
device-level block in one click.

---

## 6. What we need from our own side (not the backend team)

These are configuration tasks, not development work, and the first one is the single
biggest reason this report has so many "unverified" marks in it:

1. **Put real Cognito credentials into the project's `.env`.** The checked-out
   `.env` has **placeholder values** for `COGNITO_CLIENT_ID`,
   `COGNITO_CLIENT_SECRET` and `COGNITO_SERVICE_USERNAME`. The consequences were
   initially mistaken for other problems:
   - **Nobody can sign in locally at all.** Sign-in fails with
     `ResourceNotFoundException` ("User pool client placeholder-client-id does not
     exist") before any account is reached. *Every* Stage 1 ticket therefore had to
     skip its signed-in browser pass and substitute stubs — that is why the
     verification gaps in §2 look so broad.
   - **The public event and club pages answer 500 locally.** They authenticate as the
     service account, which also cannot. Confirmed by a differential test: the same
     dummy event id answers **404** against a `.env` with real values and **500**
     against the placeholders. **There is no defect in those pages** — this was
     verified, not assumed.

   Fixing this one file makes signed-in QA possible across the whole stage, and is a
   prerequisite for item 6 below being any use.

2. **Enable Places API (New)** on the Google Cloud project. It currently returns
   `403 ACCESS_DENIED`.
3. **Create a second Maps API key for server use**, with application restrictions set
   to None. The existing key is restricted to website referrers, so a server-side
   request is refused with "cannot be used with this API" regardless of item 1. Both
   problems must be fixed; neither alone is sufficient. This was verified by probing
   the API directly, and the failures are application-level, not network.
4. **Set quota caps** on both keys before launch.
5. **Create an Apple Services ID** with the `app.togeda.net` return URL (needed with
   B1 for 1.2).
6. **Provide a test backend address, two test accounts, and a public event and club
   with three or more photos.** All QA so far has run against production, which is why
   several paths above are marked unverified. This is the single change that would
   most improve verification coverage.

---

## 7. Standards being held

Recorded because they are the reason the above took the time it did.

- **Behaviour is ported from the iOS source, not from memory.** Limits, copy, error
  states and edge cases are read out of the Swift files and cited by file and line.
  Where the roadmap and the Swift source disagreed, the source won — and four roadmap
  errors were corrected as a result.
- **Copy is iOS's, verbatim,** except where the platform genuinely differs. Each
  change is listed in the ticket spec with its reason. For example "This device can't
  use Togeda" became "Your account can't use Togeda", because telling a browser user
  to try another computer would be false.
- **The backend contract is never hand-written.** All types are generated from the
  production OpenAPI spec; `npm run check` fails if they drift. An endpoint that
  exists only on the dev backend waits until it reaches production.
- **Security rules are enforced by tests, not convention.** Every API route is built
  through a single wrapper that forces a rate limit, a session check and validation;
  a test fails on any route that is not. Tokens live only in httpOnly cookies and
  never reach browser code. Cross-site writes are rejected before routing.
- **Every screen state is designed and built** — loading, empty, error with retry,
  processing, disabled with a reason, signed out, blocked, not found — not just the
  success case.
- **Accessibility is a release requirement,** which is why three of the seven defects
  above are keyboard and screen-reader defects rather than visual ones.

---

## 8. Audited and found correct

Checked deliberately because each would be serious if wrong; none was:

- **Photo uploads.** The object key is generated server-side and never accepted from
  the browser, so a caller cannot choose where a file lands or overwrite one whose
  name it guessed. The bucket is validated against a three-name allow-list. The
  signed URL is re-checked by host equality, so lookalike hosts fail. JPEG is enforced
  by both the declared type and the file's actual leading bytes. The signed URL never
  reaches the browser.
- **Redirect handling.** The post-sign-in `returnTo` parameter was tested against
  fourteen hostile inputs, including protocol-relative URLs, encoded path traversal,
  backslash hosts, `javascript:` and CRLF header injection. All rejected.
- **Rate limiting.** Confirmed working live, not merely configured: repeated sign-in
  attempts return `429`.
- **Error handling.** Malformed input produces a 404 or a designed error state, never
  a 500. Requests without a session cookie get 401. Cross-site POSTs are refused with
  403 before reaching any route.

---

## 9. Outstanding, and what tomorrow looks like

**In progress:** 1.7 (my profile) and 1.10 (settings).

**Queued:** 1.8 (edit profile) and 1.9 (user profile). Both reuse components 1.7 is
building, so they start when 1.7 lands rather than running in parallel and
conflicting.

**Blocked:** 1.2, on B1 and an Apple Services ID.

**One open product decision,** inside 1.9: the iOS app shares user profiles as
`https://api.togeda.net/in-app/user?id=…` — the backend host, answered by the backend
itself — while events and clubs are shared as `app.togeda.net`. The web's profile
share can either follow iOS or point at the web page. This also appears to be a
genuine bug in the existing link generation, independent of the web.

**Stage 2, discovery, can start while 1.2 waits.** Nothing in it depends on Apple
sign-in.

### One thing to be clear about: none of this is merged yet

Every completed ticket sits on its own local branch. **`feature/web-app` itself has
not changed since Stage 1 began** — it is still at the commit Stage 0 left it on.

That means the integration branch *still contains the defects listed in §3*, because
the fixes live only on the unmerged ticket branches. Verified rather than assumed:
`src/features/auth/hooks/useCityAutocomplete.ts` — the hook that requests the
browser's location unprompted and sends coordinates to a third party — is still
present on `feature/web-app`, together with the OpenStreetMap entry in the content
security policy, and the corrected password validator is absent. Ticket 1.4 deletes
the first two and 1.1 adds the third, and both are confirmed correct on their
branches.

**So nothing should be deployed from `feature/web-app` until the stage is merged.**
Closing the stage — merging the seven branches onto one base, re-running the checks
and a smoke test, then deleting the ticket branches — is the remaining process step,
and it is deliberately left until 1.8 and 1.9 are done so it happens once.

### The ticket specs are now preserved

Each ticket's specification was written into a `ios-port/<slug>/` folder that is
deliberately excluded from version control and lived only inside that ticket's
disposable worktree. Eight specs and one QA note — the full written reasoning behind
every Stage 1 decision, including two ready-to-hand backend tickets — would have been
destroyed with those worktrees. They are now copied into `docs/web-app/specs/`.

### Minor, recorded rather than fixed

- Three dead identifiers reported by the linter. Two (`mapSrc`, `mapSrcBlurred` in
  `src/app/(main)/club/[clubId]/page.tsx`) are **pre-existing**, not from Stage 1; the
  project's convention is to report unrelated dead code rather than delete it in an
  unrelated change.
- The `Switch` primitive, built in ticket 1.1, still has **no caller anywhere** — the
  privacy screen that was expected to use it turned out to need radio groups instead.
  It should either find a user in Stage 2 or be removed.

---

## 10. Update — 10 December 2026

The snapshot above is from 8 December and is left as it was written. What has changed since:

**Nine of the ten tickets are now built.** 1.7 and 1.10 finished and were merged onto
`web/stage-1-integration` (head `3ec05d3`); 1.8 (Edit profile) is committed on
`web/1.8-edit-profile` as `22b523b`; 1.9 (User profile) is built on `web/1.9-user-profile`,
stacked on 1.8 because both touch the same four `users` files. Only **1.2 Apple sign-in** is
still outstanding, and it is still blocked on work only the backend team can do.

That branch has not moved since 1.8 was cut from it, so merging 1.8 and 1.9 back will be a
fast-forward with no conflicts. Nothing has been pushed; everything is still local.

**The one open product decision is decided.** Profiles will be shared on the web's own host
(`app.togeda.net/in-app/user?id=<id>`) rather than iOS's `api.togeda.net`. The api host answers
that address with an "Opening Togeda…" install page, so a recipient never reaches the profile; the
app opens either host, because its URL handler matches on the path and its entitlements claim both.
Links already shared from the app keep working. Applied, with the reasoning kept beside the code
and in the ticket spec.

**Three more defects found and fixed**, recorded in full in QA-FINDINGS:

| | What | Found by |
|---|---|---|
| 12.1 | `/settings/privacy` had no sign-in gate — a signed-out visitor got the whole screen | the integration merge, fixed now |
| 12.2 | `/settings/delete-account` bounced twice and lost its `returnTo` | the integration merge, fixed now |
| 13.1 | Deleting every photo on Edit Profile put them back on Save | re-reading 1.8 after it was committed |

The first two were known and deliberately left out of the merge commit; both are fixed and verified
in the browser, and all seven settings routes now behave identically. The third was a live bug in
committed code: the photo hook reported an empty list both when nothing was picked and when an
upload was outstanding, and the form could not tell those apart.

**What is still owed before Stage 1 can close:**

1. **A signed-in pass over 1.8 and 1.9.** This is the real gap. Both tickets' logic is tested
   (1016 tests pass, `check` and `build` both exit 0) and both have been proven in the browser as
   far as the sign-in gates — the routes, the redirects, the CSRF behaviour and the new share-link
   rewrite all verified. But **nobody has opened either screen**, because everything past the gate
   needs an account and none was available. The friendship transitions, the sheets, the block, the
   covered states, the privacy locks, the paging, the three widths and the keyboard pass are all
   untested, and 13.1 wants one explicit check: delete every photo, confirm Save refuses.
2. **Two test accounts** to do that with — A and B, B carrying photos, events, clubs, an Instagram
   handle and a privacy setting that can be toggled.
3. **The merge back** onto `feature/web-app`, once the above is done, so it happens once.

Stage 2 remains ready to start; its own blockers (a server Maps key, an Apple Services ID) are
listed in § 5 and § 6 and have not changed.

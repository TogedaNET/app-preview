# Apple sign-in: iOS → web

iOS `b22554b` on `main` · web `bfcb244` on `claude/1-2-apple-sign-in-d67a2c` (cut from `web/1.1-auth-pages`) · 2026-12-08 · size M

**Status: specified, not buildable yet.** Two things outside this repo must land first — backend ticket B1
(`B1-BACKEND-TICKET.md`, next to this file) and an Apple Services ID (§0 below). Everything else in this
spec is decided and ready. No application code has been written.

Neither iOS repo working tree had uncommitted files in scope, so this spec describes exactly `b22554b`.

---

## 0. What the owner has to do in the Apple Developer portal

Nobody but you can do this part — it needs the Togeda Apple Developer account. It is six short steps and
costs nothing extra; the account you already pay for covers it.

1. **Check the iOS app is the "primary" one.** Open Certificates, Identifiers & Profiles → Identifiers →
   the Togeda iOS app → under Capabilities, next to Sign in with Apple, click Configure. It should say the
   app is enabled **as a primary App ID**. If it says it is grouped under something else, tell the
   engineer — the rest of this list changes.

2. **Create a Services ID.** On the same Identifiers page, click **+**, choose **Services ID**, Continue.
   - Description: `Togeda Web`
   - Identifier: `net.togeda.web` (it has to be different from the iOS app's bundle id — any unused
     name is fine, this is just a suggestion)

3. **Switch Sign in with Apple on for it.** Select the new Services ID, tick **Sign in with Apple**,
   click **Configure**, and in the box that opens pick the **Togeda iOS app** as the primary app.

4. **Add the website addresses.** In the same box:
   - Domains and Subdomains: `app.togeda.net`
   - Return URLs: `https://app.togeda.net/login`

   Add `https://app.togeda.net/register` as a second return URL as well — it costs nothing and saves a
   second trip to the portal. Then Done → Continue → Save.

5. **You do not need to upload a file to the server.** Apple's own instructions say so for this step, so
   if a guide tells you to put a verification file on the website, ignore it.
   ([Configure Sign in with Apple for the web](https://developer.apple.com/help/account/capabilities/configure-sign-in-with-apple-for-the-web):
   "You don't need to upload a file on your server to complete the registration process for domains and
   subdomains.")

6. **You do not need to create a key.** The portal offers a "Sign in with Apple private key" (a `.p8`
   file). Togeda does not need one, because the website never talks to Apple's servers directly — the
   browser hands Apple's signed proof to our server, and our backend checks it. Only create a key if the
   backend team later asks for one (B1 explains when that would happen).

**Then send the engineer one line:** the Services ID you chose in step 2 (for example `net.togeda.web`).
That is the only value the code needs.

**One thing to know about testing.** Apple refuses to work on `localhost` — their rule, not ours
("The host specified in appleid-signin-redirect-uri must include a domain name. It can't be an IP address
or localhost", [Configuring your webpage for Sign in with Apple](https://developer.apple.com/documentation/signinwithapple/configuring-your-webpage-for-sign-in-with-apple)).
So the Apple button is the one thing that cannot be tested on a developer's own machine. **Recommendation:**
test it on the real `app.togeda.net` once, after everything else is merged, rather than registering an
extra test address now. Everything around the button — the layout, the keyboard, the error states — is
testable locally without Apple.

---

## 1. Context

iOS offers three ways in on its intro screen: email and password, Google, and Apple
(`IntroView.swift:78-116`). Ticket 1.1 built the first two on the web; Apple is the gap. It matters more
than a third button normally would: someone who created their Togeda account with Apple on the phone has
**no password at all**, so without this they cannot sign in on the web by any route. Forgot-password does
not help them either — 1.1's precheck deliberately refuses Apple accounts and tells them to use the Apple
button (`isUserRegisteredFromThirdParty`, `src/lib/api/services/cognito.ts`).

Who uses it: anyone signed out, on all three of 1.1's call sites (`/login`, `/register`, and the
`AuthDialog` that opens over an event or club page so a pending join can resume).

## 2. iOS sources read

| File | What it decides |
|---|---|
| `TogedaTest3/Authentication/View/IntroView.swift:180-237` | the whole Apple flow: scopes requested, what is read off the credential, where the name goes, what is sent, error copy |
| `TogedaTest3/Authentication/View/IntroView.swift:78-116` | that Apple and Google sit side by side under one "Continue with" label |
| `TogedaTest3/Services/AuthService.swift:241-280` | `appleSignIn`: **only** `appleIdToken` goes to the backend; the per-status handling; `BlockCaseStore.clear()` on success |
| `TogedaTest3/App/ViewModel/ContentViewModel.swift:20-23,35` | `ThirdPartySignInUserInfo { firstName, lastName }`, held app-wide as `appleSignInInfo` |
| `TogedaTest3/Authentication/Registartion/View/RegistrationFullNameView.swift:119-127` | onboarding reads that name on appear and prefills both fields |
| `TogedaTest3/Authentication/View/IntroView.swift:166-177` | `updateAndValidateState`: tokens to the keychain, then revalidate |

Commits read in full: `57069b4` (2025-09-26, the commit that added Apple and Google sign-in),
`86c803e` (2026-12-02, which states that **Google and Apple sign-ups start unsubscribed**),
`1e0347c` (2026-09-09, device-level blocking, which added the device-check headers `appleSignIn` carries).

**No iOS unit test covers Apple sign-in.** The only test file matching "apple" is
`UnitTests/OffPlatformLinkMatrixTests.swift`, which is about link handling and unrelated. So §11's cases
come from this spec's rules, not from a ported test file.

## 3. Glossary

| Term | Meaning here |
|---|---|
| **Services ID** | the identifier Apple requires for a *website* (the iOS app uses its bundle id instead). §0 step 2. |
| **identity token** (`id_token`) | Apple's signed JWT proving who the person is. The only thing the backend needs. |
| **`sub`** | the user's stable id inside Apple's token. The backend keys the Apple account on it. |
| **`aud`** | who the token was issued *for*. The crux of B1: the bundle id on iOS, the Services ID on the web. |
| **first authorization** | the very first time a person approves Togeda for Apple sign-in. The only time Apple gives us their name. |

## 4. Web-fit check

| Piece | Verdict | Web approach |
|---|---|---|
| `SignInWithAppleButton` (native) | adapt | our own button, same square as the Google one, using the existing `BrandIcon name="apple"` |
| requesting the name and email scopes | port as is | `scope: "name email"` in `AppleID.auth.init` |
| the credential → `appleSignIn` call | port as is | the identity token goes to `/api/auth/apple`, which calls the backend (the browser never calls the backend) |
| carrying first and last name to onboarding | adapt | iOS holds it in an app-wide object; the web cannot keep personal data in browser storage, so the server puts it in an httpOnly cookie (Rule 7) |
| tokens into the keychain | substitute | httpOnly session cookies, already built in 0.2 — `openSession()` |
| `"Authorization failed: " + error.localizedDescription` | adapt | Togeda's own copy chosen by Apple's error code; a cancel says nothing at all (Rule 9) |
| device-check headers on `appleSignIn` | out of scope | no web equivalent exists; that is backend ticket B6, already open |
| banned or blocked account refused at sign-in | port as is | `defineRoute`'s `routeError` already maps bans and blocks (0.3); ticket 1.6 draws the blocked state |
| accepting a web-issued token at all | **blocker** | backend ticket B1 |
| an Apple Services ID existing | **blocker** | §0, owner only |

## 5. Behaviour

### The sign-in surfaces (`/login`, `/register`, `AuthDialog`)

- **Entry points:** iOS shows Apple and Google side by side on the intro screen, under a "Continue with"
  caption (`IntroView.swift:72-116`). On the web the same row sits under the email/password form on all
  three of 1.1's surfaces, because 1.1 already puts Google there.
- **Who sees what:** signed-out visitors only. All three surfaces already send a signed-in visitor to
  `safeReturnTo(returnTo)` before rendering (1.1).
- **Walkthrough:**
  1. The person presses the Apple square.
  2. Apple's library is fetched if this is the first press, then a popup opens on Apple's own domain.
  3. They sign in there (on a non-Apple device: Apple Account, password and a two-factor code).
  4. The popup closes and hands back a signed identity token, plus — **only on their very first ever
     Apple authorization for Togeda** — their first and last name.
  5. The browser POSTs that to `/api/auth/apple`. The server calls the backend's `appleSignIn`, puts the
     session in httpOnly cookies, and, if a name came back, writes the name cookie (Rule 7).
  6. The page leaves for `returnTo`, or — in `AuthDialog` — the dialog closes and the pending join runs,
     exactly as Google does today.
- **States:**
  - *loading*: the Apple square shows the shared `Spinner` and is disabled, as the Google one does. Both
    squares disable while either is working, so two popups cannot be opened at once.
  - *processing*: same as loading; the whole row stays disabled until the route answers.
  - *cancelled*: **no message, nothing logged** — the row simply re-enables (Rule 9).
  - *error*: the shared `Banner` above the form: "Apple sign-in failed. Please try again."
  - *not configured*: with no Services ID set, the button is **not rendered at all** (Rule 10), so the row
    looks exactly as it does today. This is how the feature stays invisible until §0 is done.
  - *removed or blocked*: the backend refuses; `defineRoute` maps it; 1.6 owns the screen.
  - *signed out / not found / empty / dormant on prod*: n/a — this is a sign-in control, and the backend
    endpoint is already on prod (api-map.md).
- **After it's done:** identical to Google — `signedIn(user)` empties the per-tab query cache (0.5), then
  `AccountChecks`/`useHasProfile` decides whether this is a brand-new account that must finish its profile
  first. A first-time Apple account always lands there, which is where the name cookie is read.

## 6. Rules

1. **Only the identity token goes to the backend.** iOS calls
   `client.appleSignIn(.init(query: .init(appleIdToken: idToken)))` — no name, no email, no `sub`
   (`AuthService.swift:244`). The web sends the same single value. The `email` argument in iOS's
   `appleSignIn(appleIdToken:email:)` signature is used **only** for the block-appeal flow
   (`handleBlock(blockError, email:)`, `AuthService.swift:261`), never sent to the backend.
2. **Scopes are name and email**, space-separated — `request.requestedScopes = [.fullName, .email]`
   (`IntroView.swift:182`) → `scope: "name email"`.
3. **A missing name is normal, not an error.** iOS coalesces both to `""`
   (`IntroView.swift:192-193`) and `RegistrationFullNameView` prefills only when the value is present
   (`:121-127`). Apple returns the name **once ever**: "Apple only returns the user object the first time
   the user authorizes the app. Subsequent authorization requests do not contain the user object"
   ([Configuring your webpage for Sign in with Apple](https://developer.apple.com/documentation/signinwithapple/configuring-your-webpage-for-sign-in-with-apple)).
   Anyone who already signed in with Apple on the phone will therefore arrive on the web with **no name**.
   That is expected; they already have a profile, so nothing needs prefilling.
4. **The person is the same person across iOS and the web.** Apple documents `sub` as scoped to the
   developer team, not to the client: it "uses the same identifier across all of the apps in the
   development team associated with your Apple Developer account" and "differs for the same user across
   different development teams"
   ([`id_token`](https://developer.apple.com/documentation/SigninwithAppleJS/AuthorizationI/id_token)).
   So the Services ID created in §0 yields the **same** `sub` as the iOS app, the backend finds the
   existing account, and **no duplicate accounts and no account-merging work are needed**. This is the
   assumption B1 rests on; it is stated there too.
5. **Apple sign-ups start unsubscribed from email updates.** `86c803e` is explicit: "Google and Apple
   sign-ups start unsubscribed". Concretely: `/api/auth/apple` must **not** write 1.1's email-choice
   cookie. Nothing else is needed — `emailSubscriptionFor` is already scoped to the account that cookie
   names, so a leftover cookie from someone else's sign-up cannot apply.
6. **The session is opened server-side, as Google's is.** `openSession({ accessToken, refreshToken })`
   then `session.setCookies(res.cookies)` (`src/app/api/auth/google/route.ts`). The browser receives only
   `{ success: true, user: { id } }`.
7. **The Apple name travels in an httpOnly cookie, never in browser storage.** CLAUDE.md forbids personal
   data in localStorage, and 1.1's in-memory `AuthFlowProvider` is unmounted the moment `finish()`
   navigates out of the `(auth)` layout — so a React context cannot carry it to `/onboarding`. The
   pattern 1.1 already established for the email-updates choice applies unchanged: the **server** writes
   a short-lived httpOnly cookie keyed to the account that just signed in, and the onboarding prefill
   reads it and deletes it. Mirror `src/features/auth/server/email-choice.ts` exactly: `__Host-` prefix
   in production, `httpOnly`, `secure` in production, `SameSite=Lax`, `path=/`, **24 hours**.
8. **The name is a prefill, nothing more.** It is relayed by the browser, so it is not trusted for
   anything: the person edits both fields in onboarding before they are saved, and `addBasicInfo` is what
   finally records them. Bound both strings in zod (1–100 characters, trimmed; dropped when empty).
9. **Apple's own error text never reaches a person.** iOS shows
   `"Authorization failed: " + error.localizedDescription` (`IntroView.swift:218,230`), but 1.1's rule is
   that Togeda's copy is chosen by error *code* and the provider's message is never surfaced
   (CLAUDE.md § 1.1). Apple documents exactly one code: "Currently, the only error code returned is
   `user_cancelled_authorize`. The framework returns this error code when the user clicks the Cancel
   button." So: `user_cancelled_authorize` → **silence**; anything else → "Apple sign-in failed. Please
   try again."
10. **No Services ID means no button.** `NEXT_PUBLIC_APPLE_SERVICES_ID` is optional in `src/env.js`, like
    `NEXT_PUBLIC_GOOGLE_CLIENT_ID`. Unset: the button does not render and the route answers 503, which is
    how `/api/auth/google` already behaves when Google is unconfigured.
11. **`state` is generated per attempt and checked on return.** Apple describes it as the cross-site
    request forgery mitigation for this flow. Generate with `crypto.randomUUID()`, pass it to
    `AppleID.auth.init`, and abandon the attempt without signing in if `authorization.state` differs.
12. **No `nonce` is sent**, matching iOS, which sets none. Apple's `nonce` can only be verified by whoever
    validates the token — the backend — so sending one the backend ignores would be theatre. B1 lists
    nonce verification as optional hardening for later.
13. **One popup at a time.** The press is ignored while a sign-in is in flight (iOS does the same via
    `isLoading`, `IntroView.swift:186`).

## 7. Exact copy

| Where | iOS text (verbatim) | Web text |
|---|---|---|
| row caption | "Continue with" (`IntroView.swift:72`) | unchanged — already shipped by 1.1 |
| the button itself | no label; an icon-only `SignInWithAppleButton` (`.labelsHidden()`, `:234`) | no visible label; `aria-label="Continue with Apple"`, to match 1.1's Google square |
| failure | "Authorization failed: " + Apple's own message (`:218`, `:230`) | **"Apple sign-in failed. Please try again."** — Rule 9. Apple's text is suppressed, and the phrasing mirrors 1.1's Google failure so the two read alike. |
| cancel | iOS shows the same failure banner | **nothing** — Rule 9. Cancelling is not a failure. |

The two web strings are the only copy changes, and both are listed in §9.

## 8. API contract

From `api-map.md`: one backend operation, already wrapped in the checked-in prod spec.

### `appleSignIn`: `POST /cognito/appleSignIn`

- **Used for:** the whole feature.
- **Backend service:** new function in `src/lib/api/services/cognito.ts`, beside `googleSignIn`, wrapped
  in `unwrap("appleSignIn", …)`. No auth in the spec, so it is called through `publicApi()`.
- **Web route:** `src/app/api/auth/apple/route.ts` (new) · rate limit `auth:apple` 10/min **per IP**
  (sign-in routes are always per IP) · `auth: "none"`.
- **Request from the browser:** `{ idToken: string, firstName?: string, lastName?: string }`, validated by
  a new `appleAuthSchema` in `src/lib/app-api/schemas/auth.ts`. `idToken` 1–4096 characters; the two names
  trimmed, 1–100, dropped when empty (Rule 8).
- **Request to the backend:** `appleIdToken` only (Rule 1).
- **Response to the browser:** the existing `SignInResponse` — `{ success: true, user: { id } }`. Nothing
  else, and `Cache-Control: private, no-store` as every route already sets.
- **Errors → UI:**

| Status / code | Meaning | UI |
|---|---|---|
| 503 | no Services ID configured | cannot happen from the UI: Rule 10 hides the button |
| 400 | the token was rejected | "Apple sign-in failed. Please try again." |
| 401 | the token was rejected | same |
| 403 + block payload | account or device blocked | `routeError` maps it; sign out and `/blocked` (1.6) |
| 409 | conflict | same generic copy |
| 429 | rate limited | the shared rate-limit copy `defineRoute` already produces |
| 5xx | backend down | same generic copy |

- `forwardMessage: false`, `fallback: "Apple sign-in failed"` — the backend's own message is not written
  for this person, exactly as on `/api/auth/google`.
- **Prod:** on prod. `api-map.md` confirms `POST /cognito/appleSignIn` is in both the checked-in and the
  live prod spec, and that every schema it uses matches prod. **So nothing here is dormant-on-prod** —
  the gate is B1 and the Services ID, not the spec.

### Apple's own endpoints (plain `fetch`/script, not in the OpenAPI spec)

| What | Origin | Why |
|---|---|---|
| the library | `https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js` | the only script URL Apple documents |
| the popup and its calls | `https://appleid.apple.com` | where the person actually signs in |

## 9. Web flow design

- **URLs:** none added. No page, no route group change, no `/in-app/` twin — this is a button on three
  existing surfaces. (`https://app.togeda.net/login` is registered with Apple as the return URL, but with
  the popup the browser never navigates there.)
- **Entry points:** the existing "Continue with" row on `/login`, `/register` and in `AuthDialog`.
- **Signed-out path:** this *is* the signed-out path.
- **Back, reload, share:** nothing is in the URL, so Back and reload behave as they do today. A reload
  mid-popup simply abandons the attempt. The name cookie survives a reload, which is the point of Rule 7.
- **Mobile vs desktop:** the row is already centred and already works at all three widths; a second 56 px
  square fits beside the first at 390 px. Popups are not blocked when opened from a real click, which this
  is. Nothing viewport-dependent is added.

## 10. Adaptation decisions

| iOS pattern | Web pattern | Why |
|---|---|---|
| `SignInWithAppleButton`, black or white by colour scheme | our own square using `BrandIcon name="apple"` | the web is dark-only (CLAUDE.md § Design), so the light variant has nowhere to appear; and 1.1's Google square sets the shape this must match |
| name kept in an app-wide view model | an httpOnly cookie written by the server | the web has no app-wide memory across a navigation, and personal data may not go in browser storage (Rule 7) |
| Apple's error text in a banner | Togeda's copy by error code; cancel is silent | 1.1's rule, and provider text is not written for our users (Rule 9) |
| tokens in the keychain | httpOnly session cookies | 0.2's session model |
| `isLoading` full-screen cover | the button's own spinner, both squares disabled | the web disables in place, as 1.1's Google button does |

## 11. Security and abuse review

- **`POST /api/auth/apple`** — built with `defineRoute`; order is session read → rate limit → zod → call →
  error mapping, which the helper enforces. `auth: "none"` (signing in). Rate limit `auth:apple` 10/min
  per IP. The middleware's same-origin `Origin` check covers it (it is a POST). `/api/auth/*` is excluded
  from the session refresh, which is correct here.
- **What the browser is trusted with: nothing that matters.** The identity token is Apple-signed and the
  *backend* validates it — our route does not parse it, and must not. The relayed name is a prefill only
  (Rule 8). Identity comes from the verified session afterwards, never from a body field.
- **What leaves the server:** `{ success: true, user: { id } }` and the `Set-Cookie` headers. No token, no
  email, no name.
- **The name cookie:** httpOnly, so page scripts cannot read it; `__Host-` and `Secure` in production;
  scoped to the account that just signed in, so it cannot be applied to a different person's onboarding;
  24 hours; deleted when read. It holds a first and last name — the least sensitive thing in the flow, and
  the alternative (browser storage) is the one CLAUDE.md forbids.
- **Races:** two concurrent popups are prevented in the UI (Rule 13) and would be harmless anyway — the
  second sign-in would simply overwrite the first session for the same person.
- **CSP** (`src/lib/http/csp.ts`, each with the comment the rule requires):
  - `script-src`: `https://appleid.cdn-apple.com` — Apple's library.
  - `connect-src`: `https://appleid.apple.com` — what that library calls.
  - `frame-src`: `https://appleid.apple.com` — **only if QA proves it is used.** The popup flow should not
    need it; add it in the same change if QA shows an iframe, and leave it out otherwise. Do not add it
    speculatively.
  - No nonce is needed: our code injects the script, and `'strict-dynamic'` covers that (0.4's decision,
    the same as Stripe, Google and Maps).
- **Already handled, no change needed:** `Cross-Origin-Opener-Policy` is `same-origin-allow-popups`
  (`next.config.js`), with the comment "popups this page opens (Google sign-in) can still answer it".
  Apple's popup needs exactly that, so it works as-is. **Had it been plain `same-origin`, the popup could
  not have replied and the feature would have failed silently** — worth knowing, since it is the usual way
  this integration breaks.
- **Known pre-existing issues touched:** none. This adds a sibling to an existing route and a sibling to an
  existing button.

## 12. Reuse and new code

- **Reuse:** `defineRoute`, `openSession`, `publicApi()`, `unwrap`, `SignInResponse`, `AuthFlowProvider`'s
  `finish`, `AccountChecks`/`useHasProfile`, `Banner`, `Spinner`, `BrandIcon` (which **already has an
  `apple` logo**), `Button`'s classes, `email-choice.ts` as the pattern for the name cookie.
- **New primitives:** **none.** Everything this needs already exists.
- **New files:**
  - `src/app/api/auth/apple/route.ts`
  - `src/features/auth/hooks/useAppleSignIn.ts`
  - `src/features/auth/components/AppleButton.tsx`
  - `src/features/auth/logic/apple-errors.ts` + `.test.ts`
  - `src/features/auth/server/apple-name.ts` and `src/features/auth/logic/apple-name.ts` + `.test.ts`
    (serialize/parse, account-scoped — mirroring `email-subscription.ts`)
  - `src/lib/auth/apple-script.ts` (loads Apple's library once, on demand, resolving the same promise for
    concurrent callers)
- **Changed files — all four are 1.1's, which is why this branch is cut from `web/1.1-auth-pages`:**
  - `src/features/auth/components/GoogleButton.tsx` → becomes the two-button row. Its own comment already
    says "Apple comes with ticket 1.2." Extend it rather than fork it: lift the "Continue with" caption
    and the row into one `SocialSignIn`, with the Google and Apple squares inside. **If 1.1 is still
    unmerged when this is built, this is the one real conflict surface** — keep the change to the row and
    do not touch the squares' styling.
  - `src/lib/app-api/auth.ts` → `appleSignIn`
  - `src/lib/app-api/schemas/auth.ts` → `appleAuthSchema`
  - `src/lib/api/services/cognito.ts` → `appleSignIn`
  - also `src/env.js` (`NEXT_PUBLIC_APPLE_SERVICES_ID`, `NEXT_PUBLIC_APPLE_REDIRECT_URI`, both optional),
    `src/lib/http/csp.ts`, and `src/test/api-routes.test.ts` (which enumerates the `*Api` functions).

## 13. Phases

Each leaves `npm run check` green. Phase 0 is not ours.

| # | Goal | Files | Done when |
|---|---|---|---|
| 0 | **B1 merged on prod, and §0 done** | — | the backend accepts a Services-ID token; the engineer has the Services ID |
| 1 | service, schema, route, client | `services/cognito.ts`, `schemas/auth.ts`, `api/auth/apple/route.ts`, `app-api/auth.ts`, `env.js`, `api-routes.test.ts` | `npm run check` green; the route answers 503 with no Services ID |
| 2 | pure logic + tests | `logic/apple-errors.ts`, `logic/apple-name.ts`, `server/apple-name.ts` | §14's cases pass |
| 3 | the script loader, the button, the row | `lib/auth/apple-script.ts`, `AppleButton.tsx`, `GoogleButton.tsx` → `SocialSignIn`, `csp.ts` | the row renders at all three widths with and without the Services ID set |
| 4 | wiring | `useAppleSignIn.ts`, `LoginForm`, `RegisterForm`, `AuthDialog` | a real Apple sign-in completes on `app.togeda.net` |

Ticket **1.5** owns the far end of Rule 7: `/onboarding` reads the name cookie, prefills the two fields and
deletes it. Note it there when 1.5 is built; until then the cookie is written and simply expires unused,
which is harmless.

## 14. Acceptance criteria

No iOS test file exists for this feature (§2), so these come from §6.

- [ ] Only `appleIdToken` reaches the backend — asserted in the route test, as `api-routes.test.ts` does
      for the others (Rule 1).
- [ ] `apple-errors.ts`: `user_cancelled_authorize` → no message; `""`, `undefined` and any unknown code →
      "Apple sign-in failed. Please try again." Apple's raw text is never returned (Rule 9).
- [ ] `apple-name.ts`: round-trips a name for an account; returns nothing for a **different** account id;
      returns nothing for absent, empty or malformed cookie values; trims; drops names over 100
      characters; survives a value that is not valid JSON (Rules 7, 8).
- [ ] A response with no `user` object stores no cookie and causes no error (Rule 3).
- [ ] No Services ID → the button does not render and the route answers 503 (Rule 10).
- [ ] A mismatched `state` abandons the attempt without signing in (Rule 11).
- [ ] No email-choice cookie is written by this route (Rule 5).
- [ ] The route answers only `{ success: true, user: { id } }`, with `Cache-Control: private, no-store`.

## 15. QA script (Chrome)

**Apple's part cannot be tested locally** — Apple refuses `localhost` (§0). So QA splits in two.

**Locally, without Apple (`npm run dev`, test backend), at 390 × 844, 768 × 1024 and 1280 × 800:**
1. `/login`, `/register`, and the dialog over an event → the row shows both squares, evenly spaced, nothing
   overflowing or shifting.
2. `NEXT_PUBLIC_APPLE_SERVICES_ID` unset → only the Google square, exactly as today.
3. Press Apple with the Services ID set but Apple's script blocked (DevTools request blocking) → the
   generic banner, the row re-enables, no unhandled rejection in the console.
4. Keyboard-only: Tab reaches both squares in reading order with a visible focus ring; Enter and Space
   activate; in the dialog, Escape closes and focus returns to the trigger.
5. Console and network after each: no errors, no unintended 4xx/5xx, and no request carrying the name
   anywhere but `/api/auth/apple`.

**On `app.togeda.net`, once B1 and §0 are done — the only place the real flow can run:**
6. A **brand-new** Apple account → Apple asks for consent, returns a name, and onboarding opens with both
   fields prefilled (this is the one chance to see Rule 3's happy path: it never happens again for that
   person).
7. An Apple account **that already exists from the iOS app** → signs straight in to the *same* account, no
   duplicate, no name, no onboarding (Rule 4 — the single most important check in this list).
8. Cancel the popup → nothing is shown (Rule 9).
9. From `AuthDialog` over an event → the pending join resumes after sign-in.
10. Check in DevTools that the name cookie is `HttpOnly` and `Secure`, and that it is gone after onboarding.

**Prod check:** n/a in the usual sense — the endpoint is on prod and nothing is gated on dev-only data
(§8). The equivalent check is item 2: with no Services ID, the page is byte-for-byte what it is today.

## 16. Open questions

1. **Identity token, or exchange the authorization code?** We propose sending the popup's `id_token`
   straight through, which is what iOS does and needs no key (§0 step 6). Apple's own "Verifying a user"
   page carries a note pointing web apps the other way: "To obtain the identity token from their server,
   web apps must validate the authorization code using the Generate-and-validate-tokens endpoint." Read in
   context that is about a server fetching the token itself rather than a rule against the relayed one,
   and the relayed token is signed and verified either way. **This is B1's one real decision, and it is
   the backend team's to make** — it is put to them explicitly in `B1-BACKEND-TICKET.md` §6. If they want
   the code exchanged, the owner must create a `.p8` key after all, and phase 1 changes shape.
   *Nothing else in this spec depends on the answer.*
2. **Does the backend read `real_user_status`?** Apple states the claim "isn't present or supported for
   web-based apps" ([`id_token`](https://developer.apple.com/documentation/SigninwithAppleJS/AuthorizationI/id_token)).
   If the backend requires or reads it, that is a second change inside B1. Raised in the ticket; we cannot
   see the backend to answer it.
3. **Shared script loader.** Ticket 1.4 (places) builds an on-demand Google Maps loader, and
   `apple-script.ts` is the same shape. Both branches are unmerged, so coupling them now would be a
   conflict for no gain. Follow-up: fold both into one `loadScript` helper when the stage closes on one
   base.

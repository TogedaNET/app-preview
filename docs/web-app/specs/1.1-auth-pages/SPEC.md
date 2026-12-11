# Auth pages: iOS → web

iOS `b22554b` on `main` · web `fb71d01` on `web/1.1-auth-pages` (off `feature/web-app`) · 2026-12-07 · size **L**

ROADMAP ticket **1.1 · Auth pages · `auth-pages`**. Both repos are clean; no uncommitted iOS files in scope.

> **This file is gitignored.** `ios-port/` is in `.gitignore`, so this spec lives only in this worktree
> (`.claude/worktrees/elegant-shtern-cb8010/ios-port/auth-pages/`). It is not on the branch and will not
> travel with the PR. Copy it into the main checkout when Stage 1 closes (CLAUDE.md § "Close every stage").

---

## 1. The B7 decision and what it costs

ROADMAP lists 1.1's Needs as "0.8, **B7**", and ARCHITECTURE §4 says "The web moves to them in 1.1,
once B7 lands (decided 2026-12-03)". **B7 is not on prod.** The project owner decided on 2026-12-07 to
build 1.1 on today's Cognito-direct sign-in (ticket 0.2) and not wait. This section states exactly what
that buys and what it costs, because two of B7's three asks turn out to be **already satisfied** on the
web and only the third is a real loss.

### What B7 asked for, and where the web stands

| B7's ask | Why | Where the web stands today |
|---|---|---|
| `/cognito/login` takes the password in a **POST body**, not the query string | URLs land in access logs | **Already avoided.** The web never calls `/cognito/login`. `src/app/api/auth/login/route.ts:17` calls `cognitoInitiateAuth`, which POSTs a JSON body to Cognito's `x-amz-json-1.1` endpoint (`src/lib/auth/cognito.ts:42-52`, `102-114`). No password in any URL. |
| `/cognito/refreshToken` takes the refresh token in a **POST body** | same | **Already avoided.** The middleware refreshes through `cognitoRefreshAuth` (`src/lib/auth/cognito.ts:117-128`), also a POST body. `src/middleware.ts:57` → `refreshSession`. |
| An unconfirmed account answers with an **error code**, not only the text `"user is not confirmed"` | iOS matches the text | **Already satisfied for login.** Cognito's own refusal carries `__type`, which `cognito.ts:57` reads into `CognitoError.code`. An unconfirmed account is `UserNotConfirmedException` — a code. The text match exists on iOS only because it goes through the backend, which flattens Cognito's error into one `message` string (`AuthService.swift:495-503` → `errorHandler`, `:721-739`). |

Confirmed in the checked-in spec: `/cognito/login` declares `email` and `password` as `in: query`
(`openapi/openapi.yaml`, operation `login`), and `/cognito/refreshToken` declares `refreshToken` and
`userId` the same way. Both are on prod (`api-map.md`).

### The one real cost: no backend ban check on sign-in

This is B7's actual purpose and the thing we give up.

- iOS's `signUp`, `login`, `refreshToken`, `googleSignIn` and `appleSignIn` can each answer **403 with
  `AuthBlockedError`** (`errorCode` one of `DEVICE_BLOCKED` / `ACCOUNT_BANNED`, plus a required
  `caseId`). The spec gives those five operations that response schema; every other operation uses
  `ApiError`. iOS routes it into `AuthService.handleBlock` (`AuthService.swift:110-128`), which stores
  the case and raises the block sheet.
- **Cognito knows nothing about Togeda bans.** A banned account whose Cognito user is still enabled
  signs in on the web and gets a working session. It then hits the wall on the first backend call that
  checks, where `defineRoute` already maps a 403 with a `caseId` to `{ code, caseId }` (CLAUDE.md
  § Security, `src/lib/api/errors.ts` `isAccountBlocked`).
- **Consequence:** the block is detected one request later than on iOS, and only once the person
  touches a backend endpoint that enforces it. The sign-in itself always succeeds.
- **Device blocking** (`X-Device-Check-Token`, `X-Block-Case-Id`) is not sent by the web at all. That
  is backend ticket **B6**, out of scope here, and the web has no DeviceCheck equivalent.
- **Google sign-in is the exception:** it already goes through the backend (`api.cognito.googleSignIn`,
  `src/app/api/auth/google/route.ts:40`), so a Google sign-in *does* get B7's ban check today. Email
  sign-in does not. 1.1 keeps that asymmetry; the spec notes it so nobody reads the Google path as proof
  that email sign-in is checked.

**What 1.1 must therefore do:** ticket **1.6 `account-block`** (Needs: 1.1, 0.9) owns the `/blocked`
page and the appeal. 1.1 does **not** build it. 1.1 only makes sure the signal survives: the browser
error reader already exposes `code` and `caseId` (`src/lib/app-api/errors.ts`), and the new auth routes
must not swallow a 403 that carries a `caseId`. Rule 29 below.

### The unavoidable text match — and it is not the one we expected

The task brief expected the text match to be for *unconfirmed*. On the web it is not: Cognito gives
`UserNotConfirmedException` as a code. The unavoidable match is for a **disabled** account.

AWS Cognito's `InitiateAuth` answers `NotAuthorizedException` for **both** a wrong password
(`"Incorrect username or password."`) and a disabled user (`"User is disabled."`). The code is the same;
only the message differs. iOS distinguishes them by text at `LoginView.swift:161` and `:163`:

```swift
// TogedaTest3/Authentication/Login/View/LoginView.swift
157   if message.lowercased().contains("user is not confirmed".lowercased()) {
158       self.errorMessage = "Email is not confirmed."
159       isNotEmailConfirmed = true
161   } else if message.lowercased().contains("incorrect username or password".lowercased()) {
162       self.errorMessage = "Incorrect email or password"
163   } else if message.lowercased().hasPrefix("user is disabled") {
164       self.errorMessage = "This user is blocked: contact us at info@togeda.net"
```

So 1.1 branches on **status and code** everywhere (CLAUDE.md § Security, `web-rules.md` rule 4) with
exactly **one** documented exception: inside the `NotAuthorizedException` branch of the login route it
tests the message for a `user is disabled` prefix, to tell a blocked account from a wrong password.
It is marked with a comment naming B7 as the fix, and it is the only message-text test in the ticket.

- It lives **on the server** (`src/app/api/auth/login/route.ts`), never in the browser.
- The route answers a stable code of our own (`code: "UserDisabled"`), so the browser still branches on
  a code. The text match never leaves the server.
- **This is a behaviour gap vs. ARCHITECTURE §4 and the "never on message text" rule, and it is the one
  place where B7 not being done is visible in our own code.** It is Rule 10 and open question **Q5**.

### Pre-existing issue this ticket fixes

`web-rules.md` § Known pre-existing issues, row 4, assigns this to 1.1:

> `register`, `resend` and `verify` answer with Cognito's own message text — don't copy it as "iOS's copy
> per code" — Fixed in **1.1**

Today all three return `err.message` verbatim from Cognito (`register/route.ts:17`, `resend/route.ts:17`,
`verify/route.ts:10-11`), each with the comment "Cognito's own words, until ticket 1.1 maps its codes to
iOS's copy." 1.1 replaces that with a server-side map from Cognito's `__type` to our copy (Rules 11-14,
§ "Cognito code → copy" table). Login is included even though the issue row doesn't name it, because it
currently maps every non-`NotAuthorizedException` code to Cognito's raw message
(`login/route.ts:21`) — the same defect.

### Docs to update when this lands

- `docs/web-app/ARCHITECTURE.md` §4: the line "The web moves to them in 1.1, once B7 lands (decided
  2026-12-03)" is no longer true. Replace with the 2026-12-07 decision and a pointer to this section.
- `docs/web-app/ROADMAP.md`: 1.1's **Needs** column drops `B7`; B7's row in § Backend tickets gains a
  note that only the ban check is still wanted (the query-string and error-code halves are moot for the
  web), and that it stays a prerequisite for *parity* of ban detection, not for 1.1.
- `CLAUDE.md` Status block: a "what 1.1 left" entry (START-HERE §3 step 6).

---

## 2. Context

Signing in is the gate in front of everything Stage 1 onward builds. Today the web has **one
~1,200-line `AuthModal`** (`src/features/auth/components/AuthModal.tsx`) whose six screens are inner
functions of one component, with its own input classes (`inputCls`, line 48), its own `green-*` tints
(lines 752-753, 990) and no addressable URLs. A visitor cannot be linked to sign-in, cannot bookmark it,
cannot reload it, and a signed-out person arriving on a protected page has nowhere to be sent —
`SIGNED_IN_PATHS` in `src/middleware.ts:18` is empty precisely because `/login` does not exist.

1.1 turns the four **auth** screens into real routes, and leaves the two **profile** screens alone for
1.5 (§7). It also gives the shell the three things every later ticket assumed: a `/login` the middleware
can redirect to, a `Field` primitive so no form hand-rolls inputs again, and an `AuthDialog` that signs
someone in without losing what they were doing.

**Who uses it:** a signed-out visitor who landed on a shared event or club link, someone who tapped
Join and has no account, someone who registered and never confirmed their email, and someone who
forgot their password.

**Why it matters on the web specifically:** link-preview visitors are the whole point of the public
event and club pages (ticket 0.8). Today they can see an event but the moment they act, a modal takes
over with no address, and if they close it the action is lost. After 1.1 the action resumes.

---

## 3. iOS sources read

Read in full, not via summary. `TOGEDA_IOS_ROOT=/Users/togedadev/Documents/TogedaTest3`; paths below are
relative to `TogedaTest3/` inside it.

| File | What it decides |
|---|---|
| `Authentication/View/IntroView.swift` (245 lines) | The entry screen: pitch copy, Login / Register buttons, "Continue with", Google and Apple buttons, the legal line. Already ported as `WelcomePage.tsx` (ticket 0.7). |
| `Authentication/Login/View/LoginView.swift` (249) | Login copy, the ≥6-character password rule, the disabled condition, and the three error branches including the two text matches. |
| `Authentication/Registartion/View/RegistrationView.swift` (412) | Register copy, the real password rules, the whitespace rule, the email-updates checkbox (unticked), "User already exists." → Login, and `PasswordCondition` (the live checklist). |
| `Authentication/Registartion/View/RegistrationCodeView.swift` (200) | The 6-digit code screen, the truncate-to-6 rule, the 30-second resend timer (and when it starts), confirm-then-login, and where the email choice is saved. |
| `Authentication/Login/View/ForgottenPasswordView.swift` (153) | Step 1 of forgot password: the two prechecks and their three error strings. |
| `Authentication/Login/View/ConfirmForgottenPasswordView.swift` (261) | Step 2: new password + confirm + code, the match rule, and the second copy of `validatePassword`. |
| `Authentication/Registartion/ViewModel/RegistrationViewModel.swift` (240) | `EmailSubscriptionChoice` (lines 218-239) and `subToEmail` in `addUserInfoModel` (line 23). |
| `Authentication/Registartion/View/RegistrationRefferalCodeView.swift` (184) | Where the email choice is consumed and cleared (lines 147, 153) — **1.5's territory**, read only to pin the contract. |
| `Services/AuthService.swift` (848) | Every auth call, its transport, its error funnel (`errorHandler` :721, `sanitizeMessage` :741) and `handleBlock` (:110). |
| `Core/ProfileView/Settings/EditProfileView/View/ChangePasswordView.swift` (:245-256) | The **third, stale** copy of `validatePassword`. Read to settle which rule is current. **1.10's file**, not touched here. |
| `Components/WarningTextComponent.swift` | The inline field warning: red, exclamation icon, leading-aligned. The web form is `Field`'s error line / `Banner` tone `error`. |
| `Constants/GeneralData.swift` (:23, :27-30) | `TogedaLinks`: Terms of Use, Privacy Policy, **Direct Marketing Agreement**. |
| `Helpers/Checkers.swift` (:69-74) | `isValidEmail` — a full RFC-shaped `NSPredicate` regex. |
| `UnitTests/EmailSubscriptionChoiceTests.swift` (49) | The four cases ported to Vitest (§12). |

**Commits read in full** (`git show -s`):

- **`86c803e`** 2026-12-02 — the email-consent change. The authoritative statement of the rule: "the
  email-updates box starts unticked, the code screen saves the choice in the keychain under the account
  that signs in (Login's unconfirmed accounts save false), and onboarding sends it as `subToEmail` when
  it creates the profile and then clears it, so a choice left on the device by another sign-up never
  applies and Google and Apple sign-ups start unsubscribed (iOS used to drop the choice and always send
  false); add `EmailSubscriptionChoiceTests`".
- **`5c519e9`** 2025-01-09 — "new upgrades to registration password": where the **wide** special-character
  set replaced the narrow one in `RegistrationView`.
- **`49e1fcf`** 2024-10-02 — "new change password view": where the **narrow** set in `ChangePasswordView`
  came from, and was then never updated.
- **`beb8e9c`** 2026-11-26 — the 0.6-second deferred keyboard focus on Login and Register (native-only;
  §10 says why the web does not copy it).

**Not available:** the owner's iOS decision memories
(`~/.claude/projects/-Users-borislavl-Documents-SwiftUI-TogedaTest3/memory/`) are not on this machine, as
START-HERE §8 warns. The Swift source and the commit messages are the reference, per the skill's rules.
No `*-Backend-Ticket.md` at the iOS repo root covers auth.

---

## 4. Glossary

| Term | Meaning here |
|---|---|
| **Confirmed** | The Cognito user has verified their email address. Unconfirmed users exist but cannot sign in. |
| **Disabled** | The Cognito user is switched off at the identity provider. Distinct from banned. |
| **Banned / blocked** | A Togeda *account* block, held by the backend as a case with a `caseId`. Cognito knows nothing about it. Ticket 1.6 shows it. |
| **Third-party account** | An account created through Google or Apple. It has no password, so forgot-password cannot help it. |
| **The code** | The 6-digit confirmation code Cognito emails. Used by verify and by forgot-password step 2. |
| **The email choice** | The Register page's email-updates checkbox value, carried to onboarding and sent there as `subToEmail`. |
| **`returnTo`** | A same-origin relative path to go back to after signing in. Validated by `safeReturnTo` (`src/lib/links/returnTo.ts`). |
| **The profile step** | `AuthModal`'s `registerDetails` / `googleProfile` screens: name, birth date, gender, city, occupation, photo, interests, referral code. **Ticket 1.5's**, kept running by 1.1 (§7). |
| **`AuthDialog`** | 1.1's in-context sign-in: a `Sheet` wrapping the same login and register forms, which resumes the action afterwards. |

---

## 5. Web-fit check

| Piece | Verdict | Web approach |
|---|---|---|
| Intro screen (`IntroView`) | **done in 0.7** | `WelcomePage.tsx` at `/` for signed-out visitors. 1.1 only swaps its `AuthModal` for links to `/login` and `/register`. |
| Login screen | port as is | Route `/login`. |
| Register screen | port as is | Route `/register`. |
| Code screen (`RegistrationCodeView`) | port as is | Route `/verify`. |
| Forgot password, 2 pushed screens | **adapt** | One route `/forgot-password` with two steps in component state. Two pushes become one page, because step 2 cannot be entered or reloaded on its own and its state (the email) must not go in a URL (§9). |
| Password rules | port as is | One `logic/password.ts` with tests, replacing three iOS copies (Rule 15). |
| Email-updates choice | **adapt** | iOS keychain keyed per user id → a short-lived httpOnly cookie carrying the user id, never localStorage (Rules 20-24, **Q2**). |
| Google sign-in | **already on the web** | `useGoogleLogin` auth-code flow → `/api/auth/google`. Moves from `AuthModal` onto the new pages and `AuthDialog` unchanged. |
| Apple sign-in (`IntroView` `AppleButton`) | **out of scope** | Ticket **1.2**, which needs B1 and an Apple Services ID. The buttons are not added in 1.1. |
| In-context sign-in that resumes the action | **adapt** | `AuthDialog` on `Sheet`, replacing `AuthModal` at the three join call sites. iOS has no equivalent: it pushes the whole auth stack. This is web-only and is why the ticket exists. |
| Backend ban check on sign-in | **blocker, accepted** | **Owner decision 2026-12-07:** build without B7. §1 states the cost. Not a stop. |
| Device blocking headers | out of scope | B6. The web sends none. |
| "Stay logged in" checkbox | out of scope | Commented out on iOS (`LoginView.swift:101-114`). Dead code; not ported. |
| Keyboard toolbar, deferred focus, swipe-back | substitute / drop | Native. §10. |
| `RegistrationNumberView` reading the old un-namespaced keychain key (`:176-177`) | out of scope | Phone verification is dead in iOS (ROADMAP § "Dead in iOS, never port"). Not ported. |
| The profile step (`registerDetails`, `googleProfile`) | **out of scope, kept alive** | Ticket 1.5. 1.1 must not break it; §7. |

**No blocker stops phase 1.** The only blocker-class item is B7, which the owner has decided on.

---

## 6. Behaviour, per screen

Every state below is designed, built and QA'd (`ui-adaptation.md` § states). "n/a: <why>" where a state
cannot happen.

### 6.1 `/login`

- **Entry points:** the shell's **Log in** button (`SignInButton.tsx`); `WelcomePage`'s **Login**;
  `/register`'s "Already have an account?"; the middleware's redirect for a signed-out visit to a
  signed-in path (`loginPath()`, `src/middleware.ts:73`); `/register` after "User already exists.";
  `AuthDialog`'s Log in tab.
- **Who sees what:** signed-out visitors. A **signed-in** visitor is redirected to `returnTo` (Rule 3).
- **Walkthrough:** email, password (with a show/hide toggle), **Forget Password?** link → `/forgot-password`,
  a primary **Login** button, **Continue with** and the Google button, then "Don't have an account?
  Register". Submitting posts `/api/auth/login`; on success the session cookies are set, `signedIn(user)`
  runs, and the browser goes to `returnTo` (default `/`).
- **States:**
  - *loading content* — n/a: a static form, server-rendered.
  - *processing* — the button shows `loading` with the label **Loading...** (iOS `LoginView.swift:182`), disabled, `aria-busy`.
  - *empty* — n/a.
  - *error* — field errors under the field (invalid email, short password); a sign-in refusal in a `Banner` tone `error` above the button, `role="alert"`.
  - *success* — no success UI: the page navigates away.
  - *disabled* — the Login button is disabled until the email is valid and the password is ≥6 characters and neither is empty (Rule 6).
  - *signed out* — this is the signed-out screen.
  - *unconfirmed* — not an error state: it navigates to `/verify` with the email carried in memory (Rule 9).
  - *blocked* — "This user is blocked: contact us at info@togeda.net" in the `Banner` (Rule 10). **No** sign-out and no `/blocked` redirect: nothing was signed in, and `/blocked` is 1.6's.
  - *removed or banned* — n/a here: a Togeda ban is not visible at sign-in without B7 (§1).
  - *not found* — n/a.
  - *dormant on prod* — n/a: every operation is on prod (`api-map.md`).
- **After it's done:** `signedIn(user)` empties the tab's query cache and runs `router.refresh()`
  (`SessionProvider`), so the shell paints as signed in. If the person has no profile, `AccountChecks`
  opens the profile step (§7).

### 6.2 `/register`

- **Entry points:** the shell for signed-out visitors; `WelcomePage`'s **Register**; `/login`'s "Register"; `AuthDialog`'s Register tab.
- **Walkthrough:** email, password, confirm password (one show/hide toggle drives all password fields, as
  iOS does), the **live password checklist**, the **email-updates checkbox (unticked)** with its
  Direct Marketing Agreement link, then **Submit**. Success → `/verify`.
- **States:**
  - *processing* — the Submit button `loading`. iOS shows a bare `ProgressView` here (`RegistrationView.swift:210`) with no label; the web uses `Button loading` with the label kept as **Submit** (§10).
  - *error* — one field warning at a time, in iOS's priority order (Rule 17); the live checklist turns red once a submit has been attempted (Rule 18); a server refusal in a `Banner`.
  - *email taken* — **"User already exists."** in the `Banner`, then navigate to `/login` with the email prefilled (Rule 12). iOS pushes `LoginView(email:password:)` with both prefilled (`:248`); the web prefills **only the email** (§10, security).
  - *disabled* — until the email is valid, the passwords match, the password passes every rule, and it has no spaces (Rule 16).
  - *success* — navigates to `/verify`.
  - others — as 6.1.

### 6.3 `/verify`

- **Entry points:** `/register` on success; `/login` when the account is unconfirmed; `AuthDialog` after either.
- **Reached with:** the email, and the password when the person just typed it. Held in memory by the
  flow, **never in the URL** (§9). Opened cold (a reload, a bookmark) the page has neither and shows the
  *no email* state.
- **Walkthrough:** the heading names the email, a single 6-digit numeric field, a resend control, then
  **Complete**. Completing confirms the code and — when the password is known — signs in in the same
  step, exactly as iOS does (`RegistrationCodeView.swift:94-113`).
- **States:**
  - *processing* — Complete `loading`.
  - *error* — a wrong or expired code in a `Banner`, per code (Rule 13). The empty-code warning is **"Please enter the code. If you haven't received it click on the resend button."** (`:57`).
  - *resend available* — a **Resend the code** button, available immediately on arrival (Rule 25 — iOS does **not** start the timer on entry).
  - *resend counting down* — **"Resend code in {n} seconds"** from 30 (`:67`), the button replaced by that text.
  - *success with a password* — session cookies set, the email choice stored, `signedIn(user)`, then `returnTo`.
  - *success without a password* — the account is confirmed but there is no password to sign in with: go to `/login` with the email prefilled and a `Toast` saying the email is confirmed (§10; iOS cannot reach this state).
  - *no email* (cold open) — an `EmptyState`: no code can be sent to an unknown address, with a link to `/login`. Web-only (§10).
  - *disabled* — Complete is disabled until the code is exactly 6 characters (Rule 26).
  - others — as 6.1.

### 6.4 `/forgot-password`

Two steps on one route.

**Step 1 — email**

- **Walkthrough:** email, then **Send**. On submit the server runs the two prechecks and, when they
  pass, asks for a code; the page moves to step 2.
- **States:** *processing* label **Sending...** (`ForgottenPasswordView.swift:95`) · *error* one of the
  three iOS strings (Rules 27-28) in a `Banner` · *disabled* until the email is valid and non-empty ·
  *success* → step 2.

**Step 2 — new password and code**

- **Walkthrough:** new password, confirm password, the code, then **Submit**. On success: a `Toast`, then
  `/login` with the email prefilled.
- **States:** *processing* label **Loading...** (`ConfirmForgottenPasswordView.swift:157`) · *error* the
  mismatch, empty-code or per-code message · *disabled* until the passwords match and are non-empty, the
  password passes every rule, it has no spaces, and the code is non-empty (Rule 30) · *success* → `/login`.
- **Reload** returns to step 1 with the email cleared: the email is not in the URL (§9) and the code has
  already been emailed, so the person can request a new one. iOS loses the state on back too.

### 6.5 `AuthDialog` (in-context)

- **Entry points:** `EventJoinProvider.tsx:260`, `ClubMembershipProvider.tsx:203`, `MembershipSheet.tsx:136`
  — the three places that open `AuthModal` with a join context today. Also `SignInButton` and `WelcomePage`,
  which may keep the dialog instead of navigating (**Q3**).
- **Walkthrough:** a `Sheet` with a **Tabs** segmented control, Log in / Register, over the same two
  forms the pages use, plus the verify step. Signing in closes the dialog and the pending action runs.
- **States:** every state of 6.1-6.3, inside the sheet · *resuming* — the sheet closes and the join
  sheet's own processing state takes over · *abandoned* — closing drops the pending action, as today
  (`EventJoinProvider.tsx:153-157`).
- **After it's done:** the pending action resumes **only once the person has a profile** (Rule 32). A
  brand-new account goes through the profile step first.

---

## 7. Coordination: three tickets touch `src/features/auth/`

This is the part most likely to go wrong, so it is stated as a contract.

### What `AuthModal` holds, and who owns which part

| Lines | Screen | Owner |
|---|---|---|
| `welcome` | the in-modal intro | **1.1** deletes it (0.7's `WelcomePage` replaced it at `/`) |
| `login` (~247-299, 600-700) | login | **1.1** → `/login` |
| `register` (~300-472, 700-810) | register | **1.1** → `/register` |
| `verify` (~473-528, 1060-1110) | the code | **1.1** → `/verify` |
| `registerDetails` (~815-1020) | the profile step: name, birth date, gender, **city**, occupation, **photo**, interests | **1.5** `onboarding` |
| `googleProfile` (~218-246, 815-1020) | the same profile step after Google | **1.5** `onboarding` |
| the cropper (~1115-1160) | `react-easy-crop` | **1.3** `media` |

**The photo and city code sit entirely inside the part 1.1 keeps.** `usePhotoCrop` is used at lines
830-866 and 1115-1140; `useCityAutocomplete` at 979-994 — all within `registerDetails`/`googleProfile`.

### The contract

1. **1.1 does not delete `AuthModal` outright.** It strips the four auth screens out of it and leaves the
   two profile screens working, under a narrower name (`ProfileSetupModal`). `AccountChecks.tsx:35`
   (mounted in the root layout) is the only thing that opens it, for any signed-in person without a
   profile — exactly iOS's `authenticatedNoInformation`. **1.5 deletes it** when `/onboarding` replaces it.
   - **Why:** `/onboarding` does not exist (ROADMAP: 1.5 needs 1.1, 1.3 **and** 1.4), and
     `(main)/layout.tsx` has no `hasBasicInfo` gate yet. Deleting `AuthModal` in 1.1 would leave every
     new account with no way to finish a profile. The ROADMAP's "`AuthModal` goes away" is true of its
     **auth** screens; its profile screens outlive 1.1 by one ticket.
2. **1.1 touches none of the photo or city code.** No cropper, no city autocomplete, no `PhotoPicker`.
   1.1's four pages need neither: login, register, verify and forgot-password contain only email,
   password and code fields. **1.1 designs no photo picker and no city autocomplete.**
3. **What 1.1 needs from 1.3:** nothing for its own pages. 1.3 rewrites the photo step of
   `AuthModal.tsx` onto the new shared media components and **deletes
   `src/features/auth/hooks/usePhotoCrop.ts`** — both inside the block 1.1 keeps. 1.1 must inherit that
   rewrite rather than conflict with it. 1.3 also fixes the `!`-on-outside-data issue in `usePhotoCrop.ts`
   (`web-rules.md` row 1), so 1.1 must not carry that file forward.
4. **What 1.1 needs from 1.4:** nothing for its own pages. 1.4 replaces
   `src/features/auth/hooks/useCityAutocomplete.ts` — again inside the kept block — and removes
   `nominatim.openstreetmap.org` from the CSP's `connect-src`. 1.4 also fixes the
   geolocation-without-a-user-action issue (`web-rules.md` row 7).
5. **1.1's build branches off whichever of `web/1.3-media` and `web/1.4-places` lands last**, most likely
   `web/1.3-media`. START-HERE §3 step 1 allows this: "A ticket that builds on one that isn't merged yet
   branches off that ticket's branch." The PR then targets that branch, not `feature/web-app`
   (CLAUDE.md § "One ticket at a time", step 7).
   - **Status at the time of writing:** `git log feature/web-app..web/1.3-media` and
     `..web/1.4-places` are both **empty** — neither sibling has committed yet. So the exact shape of
     their replacements is not knowable today, and this spec deliberately does not assume it.
   - **Rebase point:** `web/1.1-auth-pages` is at `fb71d01`, the tip of `feature/web-app`, with no
     commits yet. Rebasing onto 1.3 (and then 1.4) before phase 1 costs nothing.
6. **1.1 claims these files; the siblings do not touch them:** `src/app/(auth)/**`,
   `src/app/api/auth/**`, `src/lib/auth/cognito.ts`, `src/lib/app-api/{auth.ts,schemas/auth.ts,types/auth.ts}`,
   `src/features/auth/{components/Login*,Register*,Verify*,ForgotPassword*,AuthDialog*},logic/password.ts,logic/email-subscription.ts`,
   `src/components/ui/{Field,Tabs}.tsx`, `src/middleware.ts` (the `SIGNED_IN_PATHS` list only).
7. **Shared file to expect a conflict in:** `src/features/auth/README.md` (all three edit it) and the
   docs (CLAUDE.md Status block, ROADMAP Status column) — START-HERE §4 already warns that docs are the
   expected conflict.

---

## 8. Rules

Numbered and testable. Each cites its source. `IOS/` = `TogedaTest3/` inside the iOS repo.

### Email and password

1. An email is valid per the app's email check. **iOS** uses a full RFC-shaped regex
   (`IOS/Helpers/Checkers.swift:69-74`); the web keeps the existing simpler check
   (`src/features/auth/logic/validation.ts:3-5`) — see §10 for why, and Rule 31 for the server side.
2. Email comparison and storage are **case-preserving**; the field has `autocapitalize="none"`
   (`IOS/.../LoginView.swift:47`, `RegistrationView.swift:53`).
3. A **signed-in** visitor who opens `/login`, `/register`, `/verify` or `/forgot-password` is redirected
   to `safeReturnTo(returnTo)`, default `/`. Web-only: iOS cannot reach these screens while signed in. §10.
4. Every `returnTo` passes `safeReturnTo` (`src/lib/links/returnTo.ts:11-33`): a same-origin relative
   path starting with exactly one `/`, ≤512 characters, no `//host`, no backslash, no control character,
   checked before **and** after one `decodeURIComponent`. Anything else becomes the fallback. Already
   tested (`returnTo.test.ts`); 1.1 adds no new path-safety logic.

### Login

5. The login password must be **≥6 characters** — `IOS/.../LoginView.swift:236-242`
   (`unvalidPassword: password.count < 6`). This is **not** the register rule.
6. The Login button is disabled while `!isValidEmail(email) || password.count < 6 || email.isEmpty || password.isEmpty`
   — `IOS/.../LoginView.swift:191`.
7. The invalid-email warning is **"Please enter a valid email."** and shows only after a submit attempt
   (`displayError`) — `IOS/.../LoginView.swift:58-59`.
8. The short-password warning is **"The password should be at least 6 characters long."**, also only
   after a submit attempt — `IOS/.../LoginView.swift:91-92`.
9. An **unconfirmed** account sets the message **"Email is not confirmed."** and goes to the code screen,
   carrying the email **and the password** — `IOS/.../LoginView.swift:157-159`, `:204-206`. On the web:
   `UserNotConfirmedException` → navigate to `/verify` with both in memory.
10. A **disabled** account shows **"This user is blocked: contact us at info@togeda.net"** —
    `IOS/.../LoginView.swift:163-164`. On the web the login route tests the Cognito message for a
    `user is disabled` prefix inside its `NotAuthorizedException` branch and answers
    `code: "UserDisabled"`. **The single message-text test in this ticket** (§1, **Q5**).

### Cognito code → copy (replaces the pre-existing issue)

11. **Login.** `NotAuthorizedException` → **"Incorrect email or password"**
    (`IOS/.../LoginView.swift:161-162`), unless Rule 10 applies. `UserNotConfirmedException` → Rule 9.
    `UserNotFoundException` → **"Incorrect email or password"** as well — a **deliberate deviation**:
    iOS falls through to the raw message (`:166`), which would tell a stranger whether an email has a
    Togeda account. §10.
12. **Register.** `UsernameExistsException` → **"User already exists."** and route to `/login` with the
    email prefilled — `IOS/.../RegistrationView.swift:192-194`, `:248`.
    `InvalidPasswordException` → the password-rules string (Rule 19).
13. **Verify.** `CodeMismatchException` → "That code isn't right. Check it and try again."
    `ExpiredCodeException` → "That code has expired. Ask for a new one."
    `NotAuthorizedException` (already confirmed) → "This email is already confirmed. Please log in."
    **These three strings are web-only**: iOS forwards whatever the backend's `errorHandler` produced
    (`IOS/Services/AuthService.swift:536-541`), so there is no iOS copy to port. Listed in §11.
14. **Every route.** `LimitExceededException` and `TooManyRequestsException` → "Too many attempts.
    Please wait a moment and try again." Any unmapped code → the route's `errors.fallback`, never
    Cognito's own text. This is what fixes `web-rules.md` row 4.

### Register password

15. **One module.** The rules live in `src/features/auth/logic/password.ts`, with tests. iOS has **three**
    copies: `RegistrationView.swift:292-313`, `ConfirmForgottenPasswordView.swift:235-256` and
    `ChangePasswordView.swift:245-256`, plus a fourth inline copy of the special-character regex in
    `PasswordCondition` (`RegistrationView.swift:371`).
16. The rules are: **≥8 characters · at least one `A-Z` · at least one `a-z` · at least one `0-9` · at
    least one special character · no whitespace anywhere**. The special-character class is, verbatim from
    `IOS/.../RegistrationView.swift:297`:

    ```
    [\^\$\*\.\{\}\(\)\?\[\]\-!@#%&/,><':;\|_~`+=]
    ```

    i.e. the literal set `^ $ * . { } ( ) ? [ ] - ! @ # % & / , > < ' : ; | _ ~ ` + =`.
    The whitespace rule is separate (`whiteSpaces`, `:284-290`), checked against `.whitespaces`.

    > **The ROADMAP is wrong here.** ROADMAP § 1.1 says "a special character from `[!@#$&*]`". That
    > narrow set appears exactly once in iOS, at `ChangePasswordView.swift:250` — **ticket 1.10's file** —
    > and it is **stale**: it dates from `49e1fcf` (2024-10-02) and was never updated when `5c519e9`
    > (2025-01-09, "new upgrades to registration password") widened the set in `RegistrationView`.
    > Verified: `grep -rn '!@#\$&\*' IOS/TogedaTest3/` returns that one line only.
    > **1.1 ports the wide set**, which is what Register and Confirm-forgot-password actually enforce.
    > Note that `$` and `&` are in both sets, but `#` and `@` are in both too while `%`, `/`, `~` and the
    > rest exist only in the wide one — so a password accepted by Register today can be rejected by
    > Change Password. That inconsistency is **1.10's** to settle; flagged as a follow-up, not fixed here.
    > The web's current `passwordChecks` (`logic/validation.ts:7-16`) already uses a wide set but it is
    > **not** iOS's. Line 13 is
    > `/[\^$*.[\]{}()?\-"!@#%&/\\,><':;|_~+=]/`: it **adds** `"` and `\` (neither is in iOS's class)
    > and **omits the backtick** `` ` `` (which is). So today the web accepts `Passw0rd"` and rejects
    > ``Passw0rd` ``, and iOS does the opposite on both. 1.1 replaces it with the exact iOS class.
17. **Warning priority on Register**, one at a time, in this order — `IOS/.../RegistrationView.swift:133-145`:
    1. `!isValidEmail && displayError` → "Please enter a valid email."
    2. `displayError && confirmPassword != password` → "The two passwords do not match."
    3. `whiteSpaces` → "The password should not contain any spaces."
    Note the third has **no** `displayError` guard on iOS: it shows as soon as a space is typed.
18. The live checklist (`PasswordCondition`, `IOS/.../RegistrationView.swift:317-408`) shows four rows,
    each grey with a check icon before a submit attempt, **green** when satisfied, and **red with an ×**
    when unsatisfied *and* a submit has been attempted. Labels, verbatim: **"8 or more characters"**,
    **"Upper and lowercase letters"**, **"At least one number"**, **"At least one special character"**,
    with the class printed under the last as **`[^$*.{}()?-!@#%&/,><':;|_~`+=]`**.
    - Note the printed string is iOS's own human-readable rendering, which differs from the regex it
      enforces (it shows `?-!` where the class has `\?\[\]\-!`). **Ported verbatim as the label**, because
      copy is iOS's; the enforced set is Rule 16's. Flagged in §11.
19. The submit-time password message, verbatim across one line —
    `IOS/.../RegistrationView.swift:306-308`: **"Password must be at least 8 characters long, contain at
    least one uppercase letter, one lowercase letter, one number, and one special character
    [^$*.{}()?-!@#%&/,><':;|_~`+=]."**
20. The Submit button is disabled while
    `!isValidEmail(email) || !samePassword || !validatePassword(password) || whiteSpaces`, where
    `samePassword` requires a **non-empty** password — `IOS/.../RegistrationView.swift:228`, `:276-282`.

### The email-updates choice

21. The checkbox **starts unticked** — `IOS/.../RegistrationView.swift:23` (`@State var subToEmail: Bool = false`),
    commit `86c803e`. **Today's web pre-ticks it** (`AuthModal.tsx:109`, `subToEmail: true`), so this is a
    **behaviour fix**, not just a port.
22. Its label, verbatim — `IOS/.../RegistrationView.swift:159-169`: **"I agree to receive email updates
    from Togeda about events, products, apps, news, and other information included in our Direct
    Marketing Agreement."**, where *Direct Marketing Agreement* links to
    `https://docs.google.com/document/d/1tN3NsCXIetenGJTRmf_2ffzJ8n65WV5flUuBSgtD4QY/edit?usp=sharing`
    (`IOS/Constants/GeneralData.swift:30`).
23. The choice is **saved after the code is confirmed and the sign-in succeeds**, keyed to the user id
    that signed in — `IOS/.../RegistrationCodeView.swift:105`
    (`EmailSubscriptionChoice.save(subToEmail, userId: userId)`), inside the login callback.
24. **An unconfirmed account reaching the code screen from Login saves `false`** — the screen's
    `subToEmail` parameter defaults to `false` and Login passes nothing
    (`IOS/.../RegistrationCodeView.swift:21-22`, `LoginView.swift:205`). Google (and Apple) sign-ups save
    nothing at all, so they start unsubscribed.
25. **Only the account it was made for may use it.** `load(userId:)` returns `false` for a different id
    and for `nil` — `IOS/.../RegistrationViewModel.swift:231-234`. Onboarding reads it, sends it as
    `subToEmail`, then **clears** it — `IOS/.../RegistrationRefferalCodeView.swift:147`, `:153`.
    - **On the web:** an httpOnly cookie holding `{ userId, subscribed }`, set by the verify route after a
      successful sign-in. `/api/users/me/profile` reads it and uses `subscribed` **only if `userId`
      matches the verified session's user id**; otherwise `false`. It then deletes the cookie.
    - **Never localStorage** (ROADMAP § 1.1; CLAUDE.md § Security).
    - Lifetime: **Q2**.

### Verify

26. The resend timer is **30 seconds** and runs **only after a successful resend**. On arrival
    `isTimerActive` is `false`, so **Resend the code** is available immediately —
    `IOS/.../RegistrationCodeView.swift:24-26`, `:71-79`, `:182-194`. The commented-out `onAppear`
    auto-resend (`:143-155`) is **not** ported.
27. The code field holds **at most 6 characters** and is truncated as it is typed
    (`IOS/.../RegistrationCodeView.swift:42-46`), numeric keypad (`:49`). Complete is disabled while
    `code.count < 6` (`:131`).
28. Confirming runs `confirmSignUp` and then, on success, `login` with the same email and password in one
    step — `IOS/.../RegistrationCodeView.swift:94-113`. Our `/api/auth/verify` route already does exactly
    this (`verify/route.ts:20-41`); 1.1 keeps the shape and only fixes its error copy.

### Forgot password

29. Step 1 runs **three** calls in order — `IOS/.../ForgottenPasswordView.swift:60-85`:
    1. `userExistsWithEmail(email)`. A `nil`/failed answer → **"Something went wrong."** (`:80`, `:84`).
    2. `isUserRegisteredFromThirdParty(email)`. **`true`** → **"This account was created using a
       third-party service (Google or Apple) and does not have an associated password."** (`:74`).
    3. Only when `exists && isThirdParty == false` → `forgotPassword(email)`; its failure shows the
       backend's message (`:69`).
    `exists == false` → **"There is no account associated with the provided email address."** (`:77`).
    Note iOS checks third-party **before** existence in its branch order, so a third-party account that
    exists shows the third-party message, and a non-existent email falls to the "no account" message.
30. Step 2's Submit is disabled while
    `!samePassword || code.isEmpty || !validatePassword(password) || whiteSpaces` —
    `IOS/.../ConfirmForgottenPasswordView.swift:174`. Its warning order is: passwords differ → **"The two
    passwords do not match."**; else a server message; else empty code → **"Please enter the code you
    received on your email."** (`:129-135`).
31. Step 2 uses the **same** password rules as Register (Rule 16): `ConfirmForgottenPasswordView.swift:240`
    carries the identical wide class. One module serves both.

### Server and session

32. **Every route validates with zod and bounds every string** (`web-rules.md` rule 2). Passwords are
    bounded at 256 characters, codes at exactly 6, emails by `z.string().email()` plus a 254-character
    max. The register route's `min(8)` stays and gains the full rule set so the server never relies on
    the browser having checked.
33. **The pending action resumes only once the person has a profile.** `AuthDialog` signing someone in
    calls `signedIn(user)`; if `/api/users/me` says `needsProfile`, the profile step runs first (§7) and
    the pending action fires after it. iOS behaves the same way by construction: `validateTokensAndCheckState`
    lands an account with no basic info in registration, not back on the event
    (`IOS/.../LoginView.swift:152-154`). The existing resume effect already waits on `viewerReady`
    (`EventJoinProvider.tsx:152-161`); 1.1 adds the profile condition.
34. **A 403 carrying a `caseId` is never swallowed.** Any auth route that calls the backend passes it
    through as `{ code, caseId }` so 1.6 can act on it. `defineRoute` already does this; the new
    forgot-password routes must not catch it (§1).
35. **No token, password or code in a URL, a log line or a response body.** The only secrets the new
    routes handle are the password and the code, both in POST bodies. Error logs record the Cognito
    `__type` only, never the message or the email — the pattern `logout/route.ts:28` already uses.

---

## 9. Web flow design

### URLs

| URL | Group | Renders | Notes |
|---|---|---|---|
| `/login` | `(auth)` | `LoginForm` | `?returnTo=<relative path>`. `noindex`. |
| `/register` | `(auth)` | `RegisterForm` | `?returnTo`. `noindex`. |
| `/verify` | `(auth)` | `VerifyForm` | **No query parameters.** The email and password arrive in memory. `noindex`. |
| `/forgot-password` | `(auth)` | two steps | **No query parameters.** `noindex`. |

- They live in the existing **`(auth)` route group** (`src/app/(auth)/layout.tsx`), which is already a
  centred `max-w-md` column with no navigation and was written for this ticket.
- **All four are `noindex, nofollow`** via `export const metadata`. They are not public content and
  `sitemap.ts` lists only `/`. No `/in-app/` twin and no `generateMetadata`: nothing here is shareable.
- **Nothing sensitive goes in a URL.** The email is not a query parameter on `/verify` or
  `/forgot-password`: the safety rules forbid personal data in URL parameters, and an email in an address
  bar survives in history, logs and referrers. The cost is that a reload of `/verify` or of
  forgot-password step 2 loses the state and shows the cold-open state (§6.3, §6.4). iOS loses it on back
  as well, so this is not a regression.
- **`returnTo` is a query parameter** on `/login` and `/register` only, and is a same-origin relative
  path, validated by `safeReturnTo` on read (Rule 4).

### Entry points on the web

| Where | Today | After 1.1 |
|---|---|---|
| Shell **Log in** button (`SignInButton.tsx`) | opens `AuthModal` | **Q3**: a link to `/login?returnTo=<current path>`, or `AuthDialog`. |
| `WelcomePage` Login / Register | opens `AuthModal` | links to `/login` and `/register` |
| `WelcomePage` Continue with Google | `AuthModal`'s Google call | the same call, inline on the page |
| Event join (`EventJoinProvider.tsx:260`) | `AuthModal type="event" id` | `AuthDialog` |
| Club join (`ClubMembershipProvider.tsx:203`) | `AuthModal type="club" id` | `AuthDialog` |
| Membership sheet (`MembershipSheet.tsx:136`) | `AuthModal type="club" id` | `AuthDialog` |
| `AccountChecks.tsx:35` | `AuthModal initialScreen="registerDetails" required` | `ProfileSetupModal` (§7) |
| Middleware redirect (`src/middleware.ts:73`) | `loginPath()` exists, list empty | unchanged; 1.1 may add the first entries to `SIGNED_IN_PATHS` only if a 1.1 page needs it — it does not, so **the list stays empty** and 1.5 fills it. |

### The signed-out path, and resuming

1. A signed-out visitor opens a shared event link and selects **Join**.
2. `EventJoinProvider` records `pending` and opens `AuthDialog` (today: `AuthModal`) — the logic at
   `EventJoinProvider.tsx:141-149` is unchanged.
3. The person logs in or registers inside the dialog. Register → verify in the same dialog, as today.
4. On success the dialog closes, `signedIn(user)` empties the tab's cache and refreshes the route.
5. **With a profile:** the existing effect (`:152-161`) sees `pending`, `signedIn` and `viewerReady` and
   opens the join sheet on the page the person never left.
6. **Without a profile:** `AccountChecks` opens the profile step; `pending` survives in the provider's
   React state and fires when it closes (Rule 33).
7. Closing the dialog without signing in clears `pending` — today's behaviour, kept.

**Follow-up for 1.5:** once the profile step becomes the `/onboarding` **route**, step 6 breaks — a
navigation away loses the provider's React state. 1.5 needs to carry the pending action across
`/onboarding`, or accept that a brand-new account lands on the event page and taps Join once more. Noted
here so 1.5 does not discover it late.

### Back, reload, share

- `/login` and `/register` survive reload and back completely; `returnTo` rides in the URL.
- `/verify` and forgot-password step 2 do not (above). Both show a designed cold-open state, never a
  blank screen or a silent failure.
- Nothing here is shareable; no share link, no preview image.
- Signing in runs `router.refresh()`, so pressing Back after signing in lands on a page that re-renders
  as signed in rather than showing a stale signed-out shell.

### Mobile vs desktop

- **390 px:** one column, `(auth)` layout's `max-w-md`, 44 px targets, the submit button at the natural
  end of the form (not a sticky bar — these forms are short and a sticky CTA over a keyboard-raised
  viewport is worse). `dvh` units and safe-area insets come from the group layout.
- **768 px:** the same centred column; more vertical breathing room.
- **1280 px:** the same centred column. Sign-in pages do not gain from a wide layout, and ARCHITECTURE §8
  puts reading-width pages at a capped width. The surrounding page stays `bg-canvas`.
- **`AuthDialog`** follows the `Sheet` contract: a bottom sheet below `sm`, a centred `max-w-md` dialog
  from `sm`.

---

## 10. Adaptation decisions

| iOS pattern | Web pattern | Why |
|---|---|---|
| `NavigationStack` push: Intro → Login → Code, Login → Forgot → Confirm | Routes `/login`, `/register`, `/verify`, `/forgot-password` | Linkable, reloadable, and the middleware needs a `/login` to redirect to. `ui-adaptation.md`: a push becomes a route. |
| Two pushed forgot-password screens | **One route, two steps** | Step 2 cannot stand alone: it needs the email from step 1, which must not go in a URL. A second route would either carry the email in the address bar or dead-end on reload. |
| `WarningTextComponent` under a field | `Field`'s error line (`aria-describedby`, `aria-invalid`) | Same meaning; the web wires it to the input for screen readers. |
| Server/Cognito refusal as a red line of text | `Banner` tone `error`, `role="alert"` | `ui-adaptation.md` maps an inline error card to `Banner`; `role="alert"` announces it. |
| `LoadingButton` with a separate `loadingView` | `Button loading` | One primitive, `aria-busy`, disabled while pending. |
| Register's bare `ProgressView` with no label (`RegistrationView.swift:210`) | `Button loading` keeping the label **Submit** | A spinner with no label is worse on the web; the label stays iOS's. |
| Intro screen's two buttons as the only way in | A `Tabs` segmented control in `AuthDialog` | The dialog must offer both without a navigation. This is `Tabs`'s user in 1.1. |
| `.sheet`-free, full-stack push for in-context sign-in | `AuthDialog` on `Sheet` | iOS has no in-context sign-in; the web must not lose the page the person is on. Web-only addition. |
| Keyboard toolbar (`KeyboardToolbarItems`) | nothing | Native. Browsers manage their own keyboard. |
| Focus deferred 600 ms after the push (`beb8e9c`) | `autoFocus` on the first field, no delay | The delay exists because SwiftUI's keyboard slid in sideways during a push. No web equivalent. |
| `.swipeBack()` | the browser's own Back | Nothing is reachable only by gesture (`ui-adaptation.md`). |
| `eye`/`eye.slash` icon inside the field | the same, as an icon `Button` with `aria-label` "Show password" / "Hide password" and `aria-pressed` | Icon-only buttons need a name. |
| Register → Login prefilled with **email and password** (`RegistrationView.swift:248`) | prefilled with the **email only** | Writing a password the person typed into another form's state, and into a browser's autofill heuristics, for an account that already exists is not worth the convenience. Copy and flow unchanged. |
| `UserNotFoundException` → iOS shows Cognito's raw text (`LoginView.swift:166`) | **"Incorrect email or password"** | Telling an anonymous caller whether an email has an account is an enumeration oracle. The login form gives one answer for "no such user" and "wrong password". Deliberate deviation; **Q4** covers the forgot-password form, which iOS *does* make explicit. |
| iOS's RFC-shaped email regex (`Checkers.swift:69`) | the existing simple check, plus `z.string().email()` on the server | The iOS regex accepts quoted local parts, IP literals and folded whitespace. Porting it would add 1 KB of regex to the client bundle for inputs no Cognito pool accepts. The server is the authority (Rule 32), and a wrongly-rejected exotic address is a worse failure than a wrongly-accepted one that Cognito then refuses. Flagged as a known, intentional difference. |
| `KeychainManager` per-user entry for the email choice | an httpOnly cookie carrying the user id | Browsers have no keychain; localStorage is forbidden for this. The user-id check is what makes Rule 25 hold. |
| Copy: "Tap" / gesture wording | none needed | No iOS string in this ticket mentions a tap or a gesture. |

**iOS copy kept verbatim including its mistakes** (§11): "Forget Password?", "Please enter your email and
a code will be send to you!", and `PasswordCondition`'s printed character class.

---

## 11. Exact copy

Verbatim from the Swift source. The *Web* column is empty where the web uses the same string.

### Login — `IOS/Authentication/Login/View/LoginView.swift`

| Where | iOS text (verbatim) | Web |
|---|---|---|
| `:35` heading | `Sign In to Your Account` | |
| `:42` placeholder | `Email` | also the `Field` label |
| `:78` placeholder | `Password` | also the `Field` label |
| `:59` warning | `Please enter a valid email.` | |
| `:92` warning | `The password should be at least 6 characters long.` | |
| `:120` link | `Forget Password?` | **kept verbatim**, typo and all |
| `:158` error | `Email is not confirmed.` | |
| `:162` error | `Incorrect email or password` | no full stop, as iOS |
| `:164` error | `This user is blocked: contact us at info@togeda.net` | |
| `:174` button | `Login` | |
| `:182` processing | `Loading...` | **`Loading…`** — U+2026, per `ui-adaptation.md` |

### Register — `IOS/Authentication/Registartion/View/RegistrationView.swift`

| Where | iOS text (verbatim) | Web |
|---|---|---|
| `:40` heading | `Create an account` | |
| `:47`, `:85`, `:117` placeholders | `Email` · `Password` · `Confirm Password` | |
| `:134` warning | `Please enter a valid email.` | |
| `:138` warning | `The two passwords do not match.` | |
| `:142` warning | `The password should not contain any spaces.` | |
| `:334` checklist | `8 or more characters` | |
| `:342` checklist | `Upper and lowercase letters` | |
| `:366` checklist | `At least one number` | |
| `:389` checklist | `At least one special character` | |
| `:395` checklist | ``[^$*.{}()?-!@#%&/,><':;|_~`+=]`` | **kept verbatim**, though it renders the class loosely (Rule 18) |
| `:306-308` error | `Password must be at least 8 characters long, contain at least one uppercase letter, one lowercase letter, one number, and one special character [^$*.{}()?-!@#%&/,><':;\|_~`+=].` | one line |
| `:159-169` consent | `I agree to receive email updates from Togeda about events, products, apps, news, and other information included in our Direct Marketing Agreement.` | *Direct Marketing Agreement* is the link |
| `:193` error | `User already exists.` | |
| `:218` button | `Submit` | |

### Verify — `IOS/Authentication/Registartion/View/RegistrationCodeView.swift`

| Where | iOS text (verbatim) | Web |
|---|---|---|
| `:30` heading | `Verification code sent to {email}` | |
| `:38` placeholder | `Code` | |
| `:57` warning | `Please enter the code. If you haven't received it click on the resend button.` | **"click on" → "select"**: the only wording change in the ticket, per CLAUDE.md § Design ("Tap" → "Select"). Final: `Please enter the code. If you haven't received it select the resend button.` |
| `:67` countdown | `Resend code in {n} seconds` | |
| `:83` button | `Resend the code` | |
| `:123` button | `Complete` | |

### Forgot password — `ForgottenPasswordView.swift` · `ConfirmForgottenPasswordView.swift`

| Where | iOS text (verbatim) | Web |
|---|---|---|
| `Forgotten:25` heading | `Please enter your email and a code will be send to you!` | **kept verbatim** ("will be send") |
| `Forgotten:32` placeholder | `Email` | |
| `Forgotten:46` warning | `Please enter a valid email.` | |
| `Forgotten:74` error | `This account was created using a third-party service (Google or Apple) and does not have an associated password.` | |
| `Forgotten:77` error | `There is no account associated with the provided email address.` | |
| `Forgotten:80`, `:84` error | `Something went wrong.` | |
| `Forgotten:87` button | `Send` | |
| `Forgotten:95` processing | `Sending...` | **`Sending…`** |
| `Confirm:37` heading | `Enter the new Password!` | |
| `Confirm:58`, `:90` placeholders | `Password` · `Confirm Password` | |
| `Confirm:106` label | `Enter the code you received on your email.` | |
| `Confirm:116` placeholder | `Code` | |
| `Confirm:130` warning | `The two passwords do not match.` | |
| `Confirm:134` warning | `Please enter the code you received on your email.` | |
| `Confirm:157` processing | `Loading...` | **`Loading…`** |
| `Confirm:165` button | `Submit` | |

### Intro / welcome — `IOS/Authentication/View/IntroView.swift` (already on the web)

| Where | iOS text | Web |
|---|---|---|
| `:40` | `Connect, explore, and share adventures with new friends on Togeda.` | in `WelcomePage.tsx` |
| `:51`, `:63` | `Login` · `Register` | |
| `:72` | `Continue with` | |
| `:118-124` | `By signing up you agree to Togeda's Terms of Use and Privacy Policy.` | |

### Web-only strings (no iOS equivalent)

Each one is new because iOS forwards a backend message where the web has a code, or because the state
cannot occur on iOS. Listed so a reviewer can see exactly what was invented.

| Where | Web text | Why there is no iOS string |
|---|---|---|
| Verify, `CodeMismatchException` | `That code isn't right. Check it and try again.` | iOS shows the backend's `errorHandler` output (Rule 13). |
| Verify, `ExpiredCodeException` | `That code has expired. Ask for a new one.` | same |
| Verify, already confirmed | `This email is already confirmed. Please log in.` | same |
| Any route, rate limited | `Too many attempts. Please wait a moment and try again.` | iOS shows `Too many requests for addUserInfo` — a developer string, not copy. |
| Verify cold open | `We don't know which email to confirm.` + `Go to login` | iOS always arrives with the email in a binding. |
| Verify confirmed without a password | `Your email is confirmed. Please log in.` (Toast) | iOS always has the password. |
| Forgot password step 2 success | `Your password has been changed.` (Toast) | iOS silently pops two screens (`Confirm:143-146`). |
| `/login` ↔ `/register` cross-links | `Don't have an account?` `Register` · `Already have an account?` `Log in` | iOS reaches both from the Intro screen instead. |
| `AuthDialog` tabs | `Log in` · `Register` | web-only control |
| Password show/hide | `Show password` / `Hide password` (`aria-label`) | iOS's icon has no accessibility label. |

---

## 12. API contract

Nine operations, all in the checked-in spec **and on prod** (`ios-port/auth-pages/api-map.md`, prod spec
downloaded 2026-12-07). **Nothing in this ticket is dormant on prod.**

| Operation | Method and path | Used by 1.1 | Transport the web uses |
|---|---|---|---|
| `login` | `POST /cognito/login` | **no** | replaced by Cognito `InitiateAuth` (§1) |
| `signUp` | `POST /cognito/signUp` | **no** | replaced by Cognito `SignUp` |
| `confirmSignUp` | `POST /cognito/confirmSignUp` | **no** | replaced by Cognito `ConfirmSignUp` |
| `resendEmailConfirmationCode` | `POST /cognito/resendEmailConfirmationCode` | **no** | replaced by Cognito `ResendConfirmationCode` |
| `googleSignIn` | `POST /cognito/googleSignIn` | **yes, exists** | `api.cognito.googleSignIn` (`services/cognito.ts:8`) |
| `userExistsWithEmail` | `GET /cognito/userExistsWithEmail` | **yes, new** | backend: only it knows |
| `isUserRegisteredFromThirdParty` | `POST /cognito/isUserRegisteredFromThirdParty` | **yes, new** | backend: only it knows |
| `forgotPassword` | `POST /cognito/forgotPassword` | **Q1** | backend, or Cognito `ForgotPassword` |
| `confirmForgotPassword` | `POST /cognito/confirmForgotPassword` | **Q1** | backend, or Cognito `ConfirmForgotPassword` |
| `appleSignIn` | `POST /cognito/appleSignIn` | no | ticket 1.2 |

### Our `/api` routes

| Route | Change | Rate limit | Auth |
|---|---|---|---|
| `POST /api/auth/login` | **edit**: code→copy map, `UserDisabled` | `auth:login` 5/min | none |
| `POST /api/auth/register` | **edit**: code→copy map | `auth:register` 5/min | none |
| `POST /api/auth/verify` | **edit**: code→copy map, set the email-choice cookie | `auth:verify` 5/min | none |
| `POST /api/auth/resend` | **edit**: code→copy map | `auth:resend` 3/min | none |
| `POST /api/auth/google` | **edit**: set nothing; unchanged behaviour | `auth:google` 10/min | none |
| `POST /api/auth/password/check` | **new**: `userExistsWithEmail` + `isUserRegisteredFromThirdParty` + `forgotPassword`, in one call | `auth:password:check` **3/min** | none |
| `POST /api/auth/password/reset` | **new**: `confirmForgotPassword` | `auth:password:reset` **5/min** | none |
| `POST /api/users/me/profile` | **edit**: read and clear the email-choice cookie | existing | user |

- **Step 1 is one route, not three.** Three browser-visible routes would make the enumeration oracle
  three times cheaper to drive and would let a caller skip the prechecks and hit `forgotPassword`
  directly. One route runs all three server-side in iOS's order (Rule 29) and answers one outcome.
  It is the lowest limit in the ticket (3/min per IP) because it sends an email.
- **`auth: "none"` routes count per IP** (`defineRoute`, `web-rules.md` rule 1).
- Every answer is a typed `NextResponse.json<T>()` with `T` in `src/lib/app-api/types/auth.ts`, and every
  new call is added to `src/test/api-routes.test.ts` (`web-rules.md` rule 5).

### `POST /api/auth/password/check`

- **Request:** `{ email }`, `forgotPasswordCheckSchema` — `z.string().email().max(254)`.
- **Response:** `ForgotPasswordCheckResponse = { sent: true }` on success. A refusal is a 400 with
  `{ error, code }` where `code` is one of `NoAccount`, `ThirdPartyAccount`, `Unavailable`.
- **Errors → UI:**

  | Outcome | `code` | UI (Rule 29) |
  |---|---|---|
  | `userExistsWithEmail` → `false` | `NoAccount` | "There is no account associated with the provided email address." |
  | `isUserRegisteredFromThirdParty` → `true` | `ThirdPartyAccount` | the third-party string |
  | either call fails or answers nothing | `Unavailable` | "Something went wrong." |
  | `forgotPassword` refuses | `Unavailable` | "Something went wrong." |
  | 403 with a `caseId` | passed through | 1.6 (Rule 34) |
  | 429 | — | the rate-limit string |
- **`forwardMessage: false`.** The backend's message here is about an email address a stranger supplied;
  it is not written for the caller.
- **Prod:** both prechecks are on prod.

### `POST /api/auth/password/reset`

- **Request:** `{ email, password, code }`, `forgotPasswordResetSchema` — email as above, password
  `z.string().min(8).max(256)` **plus the full rule set** (Rule 16, shared with `logic/password.ts`),
  code `z.string().length(6)`.
- **Response:** `SuccessResponse`.
- **Errors → UI:** `CodeMismatchException` / `ExpiredCodeException` / `InvalidPasswordException` /
  `LimitExceededException` → Rules 13-14. `forwardMessage: false`.
- **Prod:** on prod.

### `POST /api/auth/verify` (edited)

Unchanged shape (`VerifyResponse`). It gains one thing: after `openSession` succeeds **and** the request
carried the email choice, it sets the email-choice cookie keyed to `session.user.id` (Rule 25). The
request body gains `subToEmail: z.boolean().optional()`.

### `POST /api/users/me/profile` (edited)

Reads the email-choice cookie. Uses `subscribed` only when its `userId` equals the verified session's
user id, else `false`; then deletes the cookie whatever happened. The browser **must not** send
`subToEmail` in this body any more — it is the one field the browser is not trusted with, because it is
a consent record (`web-rules.md` rule 3).

> **Note for 1.5:** `profileSchema` (`src/lib/app-api/schemas/auth.ts:40`) currently requires
> `subToEmail` from the browser. 1.1 makes it server-supplied. 1.5 owns the rest of that schema.

---

## 13. Security and abuse review

Per `web-rules.md` § Every new route handler and § Every new client flow.

| # | Risk | Where | Control |
|---|---|---|---|
| 1 | **Account enumeration** via `/api/auth/password/check` | new route | iOS's own copy tells the person whether an account exists (`ForgottenPasswordView.swift:77`), so the behaviour is ported. Mitigations: one route not three, 3/min per IP, `forwardMessage: false`, nothing logged but the outcome code. **Q4** asks whether to keep iOS's wording or make it neutral. |
| 2 | **Account enumeration** via `/api/auth/login` | edited | `UserNotFoundException` and `NotAuthorizedException` both answer "Incorrect email or password" (Rule 11). A deliberate improvement on iOS. |
| 3 | **Account enumeration** via `/api/auth/register` | edited | `UsernameExistsException` must say "User already exists." — iOS's copy and the ROADMAP's required routing to login. Unavoidable without changing the product. 5/min per IP. |
| 4 | **Password in a URL** | all | None of our calls put a password in a URL: Cognito takes a JSON body, and our own routes take POST bodies. **If Q1 chooses the backend path**, `confirmForgotPassword` declares `newPassword` as `in: query` in the spec — our server would put a **new password in a URL** on the backend's side, which is exactly what B7 objects to for login, and B7 does **not** cover this operation. That is the main reason Q1 recommends Cognito-direct. |
| 5 | **Password in a log** | all | Only the Cognito `__type` is logged (Rule 35). No message, no email, no body. |
| 6 | **Token leaking to the browser** | all | Unchanged from 0.2: `openSession` writes httpOnly cookies and the body carries only `{ id }`. No new route returns a token. `src/test/architecture.test.ts` fails on an `Authorization` header in browser code. |
| 7 | **Consent forged by the browser** | profile | The email choice never comes from a request body; it comes from an httpOnly cookie the server set, and only when its user id matches the session (Rule 25). A tampered cookie fails the match and yields `false` — the safe direction. |
| 8 | **The email choice leaking across accounts** on a shared device | cookie | The user-id check is the whole point of iOS's per-user keychain key and of the four ported tests. Same rule, same tests. |
| 9 | **Open redirect** via `returnTo` | `/login`, `/register`, middleware | `safeReturnTo` (Rule 4), already tested. 1.1 adds no new path handling and never redirects to a value taken from a request without it. |
| 10 | **Brute force** on login | `/api/auth/login` | 5/min per IP, plus Cognito's own per-user throttling and `LimitExceededException` surfacing as copy. ARCHITECTURE notes the limiter is in-memory per instance (ticket 8.3 adds a shared store), so Cognito is the real backstop here. |
| 11 | **Brute force** on the 6-digit code | `/api/auth/verify`, `/api/auth/password/reset` | 5/min per IP each; Cognito invalidates a code after repeated failures and answers `LimitExceededException`. A 6-digit code at 5 attempts a minute is 10⁶/5 minutes against one IP, and Cognito's own counter is the binding limit. |
| 12 | **Email-bombing** a third party | `/api/auth/password/check`, `/api/auth/resend` | 3/min per IP each — the two tightest limits in the ticket, because both send mail. Also the reason step 1 is a single route. |
| 13 | **CSRF** | all | Every new route is a POST and goes through the middleware's same-origin check (`src/middleware.ts:37`, `lib/http/csrf.ts`). `/api/auth/*` is exempt from the session refresh, not from the CSRF check. |
| 14 | **Double submit** | every form | The button is `disabled` and `loading` while its request is pending (`web-rules.md` § Every new client flow). The code and password forms are not idempotent, so this matters. |
| 15 | **Races** | `AuthDialog` | No live quotes or searches here, so no debounce or sequence counter is needed. The one ordering rule is Rule 33: resume only after the profile exists. |
| 16 | **Bans and blocks** | all | Rule 34: a 403 with a `caseId` passes through as `{ code, caseId }`. 1.1 builds no `/blocked` page (1.6). §1 states that email sign-in has **no** ban check at all without B7. |
| 17 | **CSP** | `/login`, `/register`, `AuthDialog` | Google Identity Services is already in `src/lib/http/csp.ts` from the existing modal; moving the same call onto pages adds no origin. **No new CSP entry in this ticket.** Apple's origins come with 1.2. |
| 18 | **Indexing** | all four pages | `noindex, nofollow`; `sitemap.ts` lists only `/`. A sign-in page in a search index is noise and an invitation. |
| 19 | **Autofill and managers** | all forms | Correct `autoComplete` on every field (`email`, `current-password`, `new-password`, `one-time-code`) so password managers behave and nothing is typed into the wrong box. |
| 20 | **localStorage** | — | 1.1 writes none. The email choice is a cookie; nothing else is stored. |

### Known pre-existing issues this ticket touches

| Issue (`web-rules.md`) | Touched how | Action |
|---|---|---|
| `register`, `resend` and `verify` answer with Cognito's own message text — *Fixed in 1.1* | directly | **Fixed** (Rules 11-14), and login too. |
| `!` on outside data in `src/features/auth/hooks/usePhotoCrop.ts` — *Fixed in 1.3* | the file lives in the slice 1.1 restructures | **Not touched.** 1.3 deletes it; 1.1 branches off 1.3 (§7). |
| The register screen asks for the browser's position as it opens and posts to `nominatim.openstreetmap.org` — *Fixed in 1.4, 1.5* | `useCityAutocomplete(screen)` is keyed on `AuthModal`'s `screen` value | **Not fixed, and must not get worse.** 1.1 removes the `register` screen from the modal, leaving `registerDetails`. The hook already fires on `registerDetails`, so the behaviour is unchanged. 1.1 must **not** mount that hook anywhere new. 1.4 removes it. |
| `getServiceToken` reads Cognito's JSON with `as` in `src/lib/api/auth.ts` | not touched | Left alone; it is the service account, not the user session. |

---

## 14. Reuse and new code

### Reuse (do not rebuild)

- **Server:** `defineRoute`, `src/lib/auth/cognito.ts` (extended, not replaced), `openSession` and
  `sessionCookies`, `routeError` and `src/lib/api/errors.ts`, `src/lib/api/services/cognito.ts`.
- **Browser:** `useSession()` and `SessionProvider`, `src/lib/app-api/core.ts` (`call`, `postJson`),
  `src/lib/app-api/errors.ts`, `src/lib/links/returnTo.ts`.
- **UI:** `Sheet`, `Button`, `Banner`, `Toast`, `Spinner`, `Icon`, `BrandIcon`, `Card`, `EmptyState`,
  `SuccessCheck`, `Divider`, and the `(auth)` group layout.
- **Google:** `GoogleProvider.tsx` and `useGoogleLogin`, unchanged.
- **Logic:** `src/features/auth/logic/validation.ts` (`isValidEmail` stays; `passwordChecks` /
  `isValidPassword` **move** to `logic/password.ts` with the corrected class — the name-and-date helpers
  stay for 1.5).

### New primitives in `src/components/ui/`

| Primitive | Props | Used by |
|---|---|---|
| `Field` | `label`, `type`, `value`, `onChange`, `error?`, `hint?`, `autoComplete`, `inputMode?`, `trailing?` (the show/hide button), ids wired with `useId` → `htmlFor`, `aria-invalid`, `aria-describedby` | all four forms, every later form |
| `Tabs` | `items: {id,label}[]`, `value`, `onChange`, `role="tablist"`, arrow keys, `aria-selected`, roving tabindex | `AuthDialog` |

**`TextArea` and `Switch`: recommended deferred.** Neither has a user in 1.1 — the four pages hold only
single-line inputs, and the email-updates control is a **checkbox** (iOS uses
`checkmark.square.fill`/`square`, `RegistrationView.swift:154`), not a switch. CLAUDE.md working rule 2
says write the minimum the ticket needs. `Switch` has its first real user in 1.5 (`visibleGender`),
`TextArea` in 1.6 (the ≤4,000-character appeal). **Q3** — building all four instead is cheap and keeps
the ROADMAP literal, so this is the owner's call.

### New files

```
src/app/(auth)/login/page.tsx
src/app/(auth)/register/page.tsx
src/app/(auth)/verify/page.tsx
src/app/(auth)/forgot-password/page.tsx
src/app/api/auth/password/check/route.ts
src/app/api/auth/password/reset/route.ts
src/components/ui/Field.tsx
src/components/ui/Tabs.tsx
src/features/auth/components/LoginForm.tsx
src/features/auth/components/RegisterForm.tsx
src/features/auth/components/VerifyForm.tsx
src/features/auth/components/ForgotPasswordForm.tsx
src/features/auth/components/AuthDialog.tsx
src/features/auth/components/PasswordChecklist.tsx
src/features/auth/hooks/useAuthFlow.ts          # the shared step state the pages and the dialog both drive
src/features/auth/logic/password.ts  + .test.ts
src/features/auth/logic/email-subscription.ts + .test.ts
src/features/auth/logic/cognito-errors.ts + .test.ts
src/lib/auth/email-choice.ts                    # server-only: the cookie's name, attributes, read/write/clear
```

### Changed files

```
src/app/api/auth/{login,register,verify,resend}/route.ts   # code → copy; verify also sets the cookie
src/app/api/users/me/profile/route.ts                      # read + clear the cookie
src/lib/auth/cognito.ts                                    # + ForgotPassword, ConfirmForgotPassword (if Q1 = Cognito)
src/lib/api/services/cognito.ts                            # + userExistsWithEmail, isUserRegisteredFromThirdParty (+ forgotPassword, confirmForgotPassword if Q1 = backend)
src/lib/app-api/{auth.ts,schemas/auth.ts,types/auth.ts}
src/lib/query/keys.ts                                      # only if a read needs a key — none expected
src/features/auth/components/AuthModal.tsx                 # → ProfileSetupModal: the 4 auth screens removed
src/features/auth/components/{SignInButton,WelcomePage}.tsx
src/features/auth/components/AccountChecks.tsx             # opens ProfileSetupModal
src/features/{event-join/components/EventJoinProvider,club-membership/components/ClubMembershipProvider,club-membership/components/MembershipSheet}.tsx
src/features/auth/logic/validation.ts                      # password checks move out
src/features/auth/README.md
src/components/ui/README.md
src/test/api-routes.test.ts
docs/web-app/{ARCHITECTURE.md,ROADMAP.md}  ·  CLAUDE.md    # §1 "Docs to update"
```

---

## 15. Phases

L-size, so five phases. Each leaves `npm run check` green and the site working.

> **Before phase 1:** rebase `web/1.1-auth-pages` onto whichever of `web/1.3-media` / `web/1.4-places`
> has landed (§7 item 5). The branch has no commits, so this is free.

| # | Goal | Files | Done when |
|---|---|---|---|
| **1** | **Server: codes, copy and the two new routes.** Add `ForgotPassword`/`ConfirmForgotPassword` per **Q1**; add the two precheck service functions; write `logic/cognito-errors.ts` (code → copy) with tests; fix the four existing routes; add the two new routes, their schemas, types and `*Api` calls. | `lib/auth/cognito.ts`, `lib/api/services/cognito.ts`, `app/api/auth/**`, `lib/app-api/**`, `logic/cognito-errors.*`, `test/api-routes.test.ts` | `npm run check` green; every Cognito code answers our copy, never Cognito's; the existing modal still signs in, registers and verifies exactly as before, now with the new copy. |
| **2** | **Pure logic and the ported tests.** `logic/password.ts` with the exact iOS class; `logic/email-subscription.ts`; `lib/auth/email-choice.ts`; wire the cookie into `/api/auth/verify` and `/api/users/me/profile`. | `logic/password.*`, `logic/email-subscription.*`, `lib/auth/email-choice.ts`, `logic/validation.ts`, two routes | `npm run check` green; the four `EmailSubscriptionChoiceTests` cases pass as Vitest; **the existing modal's pre-ticked box is flipped to unticked** and the choice now reaches the profile call. |
| **3** | **Primitives and the four forms.** `Field` (+ `Tabs`, + `TextArea`/`Switch` per **Q3**); `PasswordChecklist`; `LoginForm`, `RegisterForm`, `VerifyForm`, `ForgotPasswordForm`, `useAuthFlow`. Not yet mounted anywhere. | `components/ui/**`, `features/auth/components/*Form.tsx`, `hooks/useAuthFlow.ts` | `npm run check` green; the design-system test passes (no raw `stone-*`/`white`/`black`, no inline `<svg>`); the site is unchanged because nothing imports the forms yet. |
| **4** | **The four pages.** `(auth)/login`, `/register`, `/verify`, `/forgot-password`, each with `noindex` metadata and the signed-in redirect (Rule 3). | `app/(auth)/**` | `npm run check` and `npm run build` green; all four pages work end to end at all three widths with the keyboard; the old modal still works untouched. |
| **5** | **Swap the entry points and retire the auth screens.** `AuthDialog`; rewire the three join call sites, `SignInButton` and `WelcomePage`; strip `AuthModal` to the profile screens as `ProfileSetupModal`; point `AccountChecks` at it; update the two READMEs and the three docs. | the call sites, `AuthModal.tsx` → `ProfileSetupModal.tsx`, `AccountChecks.tsx`, READMEs, `CLAUDE.md`, `ROADMAP.md`, `ARCHITECTURE.md` | `npm run check` and `npm run build` green; a signed-out visitor can join an event through the dialog and the action resumes; a brand-new account still reaches the profile step; no `green-*` class and no `inputCls` left in `features/auth`. |

**Phase order matters:** phases 1 and 2 improve today's modal without changing any UI, so a problem shows
up against known-good screens. Phase 5 is the only one that changes how anyone reaches sign-in, and by
then everything it needs is already green.

---

## 16. Acceptance criteria

### Ported iOS tests

`UnitTests/EmailSubscriptionChoiceTests.swift` → **`src/features/auth/logic/email-subscription.test.ts`**.
The iOS entry is a keychain item keyed `emailSubscription.<userId>`; the web entry is the cookie's
`{ userId, subscribed }`. Same four cases, same inputs, same outputs.

- [ ] **`testNoChoiceIsUnsubscribed`** — no cookie → `false`; and a session with no user id → `false`.
      (`XCTAssertFalse(load(userId: userA))`, `XCTAssertFalse(load(userId: nil))`)
- [ ] **`testTickedChoiceAppliesToItsAccountOnly`** — cookie `{userA, true}` → `true` for `userA`,
      **`false` for `userB`**. The core rule.
- [ ] **`testUntickedChoiceIsUnsubscribed`** — `{userA, true}` overwritten by `{userA, false}` → `false`.
- [ ] **`testClearedChoiceIsUnsubscribed`** — `{userA, true}` then cleared → `false`.
- [ ] Web-only, same spirit: a malformed or unparseable cookie → `false` (never `true`).

### `src/features/auth/logic/password.test.ts` (no iOS test exists; cases from Rules 16-20)

- [ ] `Passw0rd!` → valid. `Passw0rd` → invalid (no special). `passw0rd!` → invalid (no upper).
      `PASSW0RD!` → invalid (no lower). `Password!` → invalid (no digit). `Pas0rd!` → invalid (7 chars).
- [ ] `Passw0rd !` → invalid (space), and the space rule is reported separately from the others.
- [ ] **Every character of the iOS class is accepted**, one test per character:
      `^ $ * . { } ( ) ? [ ] - ! @ # % & / , > < ' : ; | _ ~ \` + =`
- [ ] The three characters today's web implementation gets wrong (`logic/validation.ts:13`) — the
      regression tests for Rule 16:
      - `Passw0rd"` → **invalid** (`"` is not in iOS's class; the web accepts it today)
      - `Passw0rd\` → **invalid** (`\` is not in iOS's class; the web accepts it today)
      - ``Passw0rd` `` → **valid** (the backtick *is* in iOS's class; the web rejects it today)
- [ ] The checklist reports the four rows independently, so partial progress shows (Rule 18).

### `src/features/auth/logic/cognito-errors.test.ts`

- [ ] `UserNotConfirmedException` → the verify outcome, never a message. `UsernameExistsException` →
      "User already exists." + the go-to-login outcome. `CodeMismatchException`, `ExpiredCodeException`,
      `LimitExceededException`, `TooManyRequestsException` → their strings (Rules 13-14).
- [ ] `NotAuthorizedException` with `"Incorrect username or password."` → "Incorrect email or password".
- [ ] `NotAuthorizedException` with `"User is disabled."` → `UserDisabled` and iOS's blocked string
      (Rule 10). Case-insensitive, prefix only — `"user is disabled and ..."` matches.
- [ ] `UserNotFoundException` → "Incorrect email or password" (Rule 11, the deliberate deviation).
- [ ] **An unknown code never returns Cognito's message** — it returns the route's fallback. This is the
      regression test for the pre-existing issue.

### Behaviour

- [ ] `/login` refuses a submit until the email is valid and the password is ≥6 characters (Rule 6) and
      shows iOS's two warnings only after an attempt (Rules 7-8).
- [ ] `/register` refuses a submit until every password rule passes and the passwords match (Rule 20),
      shows one warning at a time in iOS's order (Rule 17), and the space warning appears with no
      attempt needed.
- [ ] **The email-updates box is unticked on first paint** (Rule 21) and its label links to the Direct
      Marketing Agreement (Rule 22).
- [ ] Registering with an existing email shows "User already exists." and lands on `/login` with the
      email, and **not** the password, prefilled (Rule 12 + §10).
- [ ] An unconfirmed account logging in lands on `/verify` with "Email is not confirmed." and can confirm
      and sign in in one step (Rules 9, 28).
- [ ] **Resend is available immediately on arriving at `/verify`**, and only after using it does the
      30-second countdown appear (Rule 26).
- [ ] The code field never holds more than 6 characters (Rule 27).
- [ ] Forgot password: a Google account shows the third-party string; an unknown email shows the
      no-account string; a real password account receives a code and reaches step 2 (Rule 29).
- [ ] Forgot password step 2 enforces the same password rules as Register (Rule 31).
- [ ] A signed-in visitor opening any of the four pages is redirected to `returnTo` (Rule 3).
- [ ] `returnTo=//evil.com` and `returnTo=https://evil.com` both land on `/` (Rule 4).
- [ ] A signed-out visitor selecting Join on an event signs in through `AuthDialog` and the join sheet
      **opens by itself** on the same page.
- [ ] A **brand-new** account joining an event reaches the profile step before the join resumes (Rule 33).
- [ ] After sign-up the new profile is created with `subToEmail` matching the box, and the cookie is gone
      afterwards (Rule 25).
- [ ] No answer from any auth route contains a token; no log line contains a password, a code or an email.
- [ ] `npm run check` and `npm run build` both pass; the design-system and architecture tests pass.

---

## 17. QA script (Chrome, run automatically)

**Data needed — ask the owner before QA starts:**
- The **test backend** address for `BACKEND_URL`, and the matching Cognito pool values in `.env`.
  *(This worktree has no `.env` and no `node_modules`; both are needed before anything runs. I will
  never create or modify `.env`.)*
- **Three test accounts on the test backend:** (a) a confirmed email+password account with a complete
  profile; (b) a **Google** account, for the third-party branch of forgot password; (c) a disposable
  email address I may register and confirm, with access to its inbox for the code.
- **An unconfirmed** account, or permission to create one (register and do not confirm).
- A **disabled** Cognito user, if the owner can disable one, to verify Rule 10. If not, that path is
  reported as **untested**, not as done.
- An event and a club on the test backend for the resume path.
- The **localhost port** registered on the Google OAuth client (START-HERE §1), or Google sign-in cannot
  be tested.

**Widths:** 390 × 844 · 768 × 1024 · 1280 × 800. Dev server **and** a production build (START-HERE §7:
React's double mount in dev has already hidden one bug in this repo).

1. `/login` → submit empty → "Please enter a valid email." → expect no request sent.
2. `/login` with a valid email and a 5-character password → the ≥6 warning, button disabled.
3. `/login` with the wrong password → "Incorrect email or password"; no mention of whether the account exists.
4. `/login` as account (a) → lands on `/`, the shell shows signed in, no console error.
5. `/login?returnTo=/event/<id>` as (a) → lands on that event. Then `?returnTo=//evil.com` → lands on `/`.
6. `/login` while signed in → redirected away (Rule 3).
7. `/login` as the **unconfirmed** account → "Email is not confirmed." then `/verify`; confirm with the emailed code → signed in in one step.
8. `/verify` opened cold → the *no email* state with a link to login; no request sent.
9. `/verify` → **Resend the code** is present on arrival; use it → "Resend code in 30 seconds" counting down; the button returns at 0.
10. `/verify` → type 8 digits → only 6 remain; Complete disabled at 5.
11. `/verify` → a wrong code → the code-mismatch string, **not** Cognito's wording.
12. `/register` → walk every password rule one at a time and watch the checklist rows turn green independently; type a space → the space warning with no submit.
13. `/register` → **the email-updates box is unticked**; its link opens the Direct Marketing Agreement.
14. `/register` with account (a)'s email → "User already exists." → `/login` with the email filled and the password **empty**.
15. `/register` with disposable email (c), box **ticked** → `/verify` → confirm → the profile step opens → complete it → **`/api/users/me/profile` is called with `subToEmail: true`** (check the network panel) and the email-choice cookie is gone afterwards.
16. Repeat 15 with the box **unticked** on a second disposable address → `subToEmail: false`.
17. `/forgot-password` with Google account (b) → the third-party string.
18. `/forgot-password` with an unknown email → the no-account string.
19. `/forgot-password` with (c) → step 2; mismatched passwords → the mismatch warning; a wrong code → the mismatch string; the right code and a valid password → the Toast and `/login`; sign in with the new password.
20. **Reload** on `/verify` and on forgot-password step 2 → the cold-open state, never a blank screen or a hung spinner.
21. **Resume, event:** signed out, open `/event/<id>`, select Join → `AuthDialog` → log in as (a) → **the dialog closes and the join sheet opens by itself.** Do **not** complete a join on real data (START-HERE §7); stop at the sheet.
22. **Resume, club:** the same through `ClubMembershipProvider` and `MembershipSheet`.
23. **Resume, new account:** signed out, select Join, register a fresh disposable account in the dialog → the profile step comes first, then the join sheet (Rule 33).
24. **Abandon:** open `AuthDialog`, press Escape → the pending action is dropped, the page is untouched, focus returns to the Join button.
25. `AuthDialog` → switch Log in / Register with the **arrow keys** on the tabs.
26. Google sign-in from `/login`, from `/register` and from `AuthDialog`.
27. The **disabled** account, if available → iOS's blocked string (Rule 10).
28. **Keyboard-only pass** of all four pages and the dialog: Tab order top to bottom, a visible focus ring on every control including the show/hide buttons, Enter submits each form, Escape closes the dialog and returns focus to the trigger, and the password-manager autofill lands in the right fields.
29. **Console and network** after every flow: no CSP violation, no React warning, no 4xx or 5xx that the step did not intend, **and no request body or URL containing a password, a code or a token**.
30. **Prod check:** `BACKEND_URL=https://api.togeda.net npm run dev` → `/login`, `/register`,
    `/forgot-password` all render and behave the same. Every operation is on prod, so nothing here is
    dormant; this run is to confirm the site keeps working on prod (CLAUDE.md rule 5), not to find a gate.
    **Stop before any action that changes real data.**
31. The **old modal still works** after phases 1-4 and before phase 5: register, verify and the profile
    step, with the new copy.

---

## 18. Open questions

Each states what was found, what it changes, and a recommendation.

### Q1 — Forgot password: through the backend, or straight to Cognito?

**Found.** ROADMAP § 1.1 names `forgotPassword` → `confirmForgotPassword`, and both are on prod. But the
spec declares `confirmForgotPassword`'s parameters as `in: query`, including **`newPassword`**. Routing
through the backend therefore puts a freshly chosen password in a URL on the backend's side, where it
lands in access logs — precisely B7's objection to `/cognito/login`, and B7 does **not** cover this
operation. Cognito's own `ForgotPassword` and `ConfirmForgotPassword` take a JSON body, need no new
dependency, and would sit beside the six actions `src/lib/auth/cognito.ts` already has.

**Either way** the two prechecks (`userExistsWithEmail`, `isUserRegisteredFromThirdParty`) must go
through the backend: only it knows whether an account is third-party.

**Changes.** Nothing a person sees. It changes which server the last two steps talk to, whether a new
password appears in a log, and the error codes we branch on (Cognito's `__type` vs the backend's
flattened message — the better branch is Cognito's).

**Recommendation: Cognito-direct for `ForgotPassword` and `ConfirmForgotPassword`.** It keeps the new
password out of every URL, matches ticket 0.2's decision for sign-in, and gives real error codes. The
cost is one more place where the web diverges from iOS's transport — the same divergence sign-in already
has — and it should be added to B7's write-up as a fourth ask.

### Q2 — How long should the email-choice cookie live?

**Found.** iOS stores the choice in the keychain and keeps it **until onboarding succeeds and clears it**
(`RegistrationViewModel.swift:227-238`, `RegistrationRefferalCodeView.swift:153`) — effectively forever
if onboarding is abandoned. ROADMAP § 1.1 asks for "a short-lived httpOnly cookie". Those two pull in
opposite directions, and a cookie has to name a number.

**Changes.** Only for someone who ticks the box, then abandons onboarding and comes back later. Past the
lifetime their consent is forgotten and the profile is created **unsubscribed**. Forgetting consent is the
safe direction; the cost is a person who said yes and is not subscribed.

**Recommendation: 24 hours.** Long enough for onboarding in one or two sittings, short enough to be
honestly "short-lived", and the failure is the safe one. **1 hour** is defensible if the owner wants it
tighter. Either way the behaviour differs from iOS and belongs in the adaptation table.

### Q3 — Which of the four deferred primitives does 1.1 build?

**Found.** ROADMAP § 1.1 assigns `Field`/`TextArea`, `Switch` and `Tabs`. `Field` and `Tabs` have real
users here. **`TextArea` and `Switch` do not:** the four pages hold only single-line inputs, and the
email-updates control is a checkbox, not a switch (`RegistrationView.swift:154`). `Switch`'s first user is
1.5 (`visibleGender`), `TextArea`'s is 1.6 (the appeal field). CLAUDE.md working rule 2 says write the
minimum the ticket needs; `ui-adaptation.md` says create a primitive on first need.

**Changes.** Nothing a person sees. Building them now means two primitives with no call site and no
exercise until a later ticket; deferring means editing the ROADMAP line.

**Recommendation: build `Field` and `Tabs` now, defer `TextArea` to 1.6 and `Switch` to 1.5,** and move
them in the ROADMAP. Building all four is cheap, so if you would rather keep the ROADMAP literal, say so
and I will.

### Q4 — Does forgot password keep telling people whether an account exists?

**Found.** iOS says it outright: "There is no account associated with the provided email address."
(`ForgottenPasswordView.swift:77`) and "This account was created using a third-party service (Google or
Apple)…" (`:74`). On a public website that is an enumeration oracle: anyone can test an address and learn
whether it has a Togeda account, and whether it is a Google account. Rate limiting (3/min per IP) slows
it, it does not stop it, and ARCHITECTURE notes the limiter is per-instance until ticket 8.3.

**Changes.** Keeping iOS's copy means both platforms behave identically and a person who mistyped their
email is told so immediately. The neutral alternative — one message such as "If that email has an
account, we've sent a code" — closes the oracle but then a Google user who tries to reset gets no
explanation, which is a real usability loss, and the two platforms diverge in something a person reads.

**Recommendation: keep iOS's copy for now,** because behaviour is iOS's and the third-party message is
genuinely helpful. The whole guard is then the rate limit, which I would hold at 3/min per IP. If you
would rather close the oracle, the cleanest version is to keep the third-party message (it only fires for
an address that *does* have an account, which the caller is then told anyway) and make the not-found case
neutral — a one-line change in phase 1.

### Q5 — Confirm you accept the one message-text test

**Found.** With Cognito-direct sign-in, a wrong password and a disabled account both answer
`NotAuthorizedException`; only the message differs. To show iOS's "This user is blocked: contact us at
info@togeda.net" instead of "Incorrect email or password", the login route must test the message for a
`user is disabled` prefix (§1). This is the single exception to CLAUDE.md's "branch on status and `code`,
never on message text", it lives on the server, and it answers our own stable code so the browser still
branches on a code.

**Changes.** Accepting it means a disabled account gets iOS's explanation. Refusing it means a disabled
account is told "Incorrect email or password" — not wrong exactly, but it sends someone to reset a
password that will not help, and the real cause is invisible until B7 lands.

**Recommendation: accept it,** commented and pointing at B7. If Cognito ever reworded that message the
test would silently fall back to "Incorrect email or password", which is the safe direction. QA step 27
verifies it, and if no disabled account is available it is reported untested.

---

## 19. Follow-ups (not this ticket)

- **1.10 `settings`:** `ChangePasswordView.swift:250` still enforces the stale narrow class
  `[!@#$&*]`, so a password Register accepts can be refused when changing it. 1.10 should adopt
  `logic/password.ts` and the question of whether to fix iOS too is the owner's.
- **1.5 `onboarding`:** carrying the pending join action across the `/onboarding` **route** (§9), the
  `hasBasicInfo` gate in `(main)/layout.tsx` (ARCHITECTURE §4 describes it; it does not exist yet),
  deleting `ProfileSetupModal`, and the rest of `profileSchema` — including `occupation: "Work"` and the
  **random 15-digit `phoneNumber`** that `AuthModal.tsx:106-107` currently invents.
- **1.6 `account-block`:** `/blocked`, the appeal, and `TextArea`.
- **1.2 `apple-sign-in`:** the Apple buttons that `IntroView` has and the web does not.
- **8.3 `rate-limit-store`:** the per-instance limiter is the only brute-force and email-bombing guard on
  these routes besides Cognito's own.
- **B7:** worth keeping open for the ban check alone, plus Q1's fourth ask. Its other two asks are moot
  for the web.

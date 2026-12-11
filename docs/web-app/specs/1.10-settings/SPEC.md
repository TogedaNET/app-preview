# Ticket 1.10 · Settings — port spec

**Branch** `claude/1-10-settings-1e2c1b`, cut from `web/1.1-auth-pages` (needs 1.1's
`lib/validation/password.ts`, `Field`, `buttonClasses`, `softDisabled`,
`features/auth/logic/cognito-errors.ts`).
**iOS source** `/Users/togedadev/Documents/TogedaTest3` (HEAD `b22554b`), read-only.
**ROADMAP** § "1.10 · Settings · `settings`".

---

## 0. What the ROADMAP got wrong, and what the Swift source says instead

Read side by side with `openapi/openapi.yaml`. Nine differences; none changes the scope, four change
what gets built.

| # | ROADMAP / brief says | Source says | Effect |
|---|---|---|---|
| 1 | iOS path `Core/ProfileView/View/Settings/*` | `Core/ProfileView/Settings/*` — there is no `View/` level | none, but the path in CLAUDE.md and the ROADMAP is wrong |
| 2 | "Privacy — events and clubs friends-only" | **not** toggles: two radio groups, Everyone / Friends Only, each with a description line, and an explicit **Save** (`UserPrivacyView.swift:37-88`) | `Switch` has **no caller in 1.10** either (see §12) |
| 3 | "Blocked users — unblock people" | page size **15**, and `getBlockedUsers` is paged with `pageNumber`/`pageSize` | `usePagedList` here too, not just on `saved` |
| 4 | "`saved` — saved events, `getUserSavedPosts` via `usePagedList`" | a **2-column grid of `EventComponent`** (`BookmarkedEventsView.swift:14-44`), not `PostCell` | the tile is a new component; 2.1's `EventCard` is a different thing (§7) |
| 5 | "optional feedback (`submitAccountDeletionFeedback`)" | iOS does not send the raw text: it composes a **support block** with name, email, user id, gender, age, city, country, app version and device (`UserSettingsView.swift:224-250`) | composed **server-side** (§8) |
| 6 | "`hasPaidPosts` blocks deletion" | right, but it is checked **on pressing Delete**, not on page load, and its answer is a `StripeResponseDto` whose `data` is the **string** `"true"`/`"false"` | the check is part of the delete call (§8) |
| 7 | "Privacy Policy, Terms" | iOS's row says **"Terms of Use"**; also "Saved Events", "User Privacy", "Blocked Users" (not "Saved", "Privacy", "Blocked users") | copy is iOS's, verbatim |
| 8 | brief: the external links need "the off-platform guard" | the guard is for **user-supplied** links. `TogedaLinks` are first-party, and `lib/config/off-platform-links.ts`'s own header says so: "Off-platform links the app *renders* go through the guard…; these are our own". No matcher exists yet anyway (5.3 builds `LinkGuard`) | `rel="noopener noreferrer nofollow"` + `target="_blank"`, no guard. §6 |
| 9 | ROADMAP puts `password` under `/settings` | iOS puts Change Password **inside Edit Profile** (`EditProfileView.swift:252-270`), which is ticket 1.8 | the row goes on `/settings` so the route is reachable; 1.8 links the same route from Edit Profile. §5 |

### Two iOS bugs this port does not copy

- **`ChangePasswordView.swift:131`** shows "The new password must be different than the old one."
  when `differentNewPassword` is **true** — i.e. when they *are* different. The button's `disabled`
  uses `!differentNewPassword` correctly, so the warning is simply inverted and unreachable in the
  state it describes. The web tests `new === old`.
- **`UserSettingsView.swift:250`** `try await userSendsUsEmail(...)` runs *before* `deleteUser()` in
  the same `Task` with no `catch`. Any failure of the **optional** feedback email — including a
  `feedback` over the spec's `maxLength: 2000`, which iOS's unbounded field allows — throws, so
  `deleteUser` never runs and the person sees nothing happen. The web caps the field and treats the
  feedback as best effort: a failed email never blocks the deletion (§8).

### Two spec facts worth stating

- `MiniUser.profilePhotos` is a required **array**, which may be empty. iOS reads
  `user.profilePhotos[0]` (`BlockedUsersView.swift:37`) and would trap on an empty one. The web
  passes `profilePhotos[0]` to `Avatar`'s optional `src`, which falls back to initials.
- `updatePrivacy` declares both query parameters `required: false`. We always send both, as iOS
  does, so a partial write is impossible.

---

## 1. Why change password does not call the backend

`POST /users/changePassword` takes `prevPassword` and `newPassword` **as query parameters**
(`openapi.yaml`, and iOS `APIClient.swift:446`). Every call writes both the old and the new password
into the backend's access logs in plaintext. Recorded as QA finding §1.7 with a backend ask already
raised. **We do not call it.**

Instead the route talks to Cognito directly, exactly as ticket 1.1 did for the password **reset**
— `cognitoConfirmForgotPassword` in `src/lib/auth/cognito.ts` carries the same reasoning for the
same reason. **This is the second place the web routes around the same backend problem.** Both
should be deleted the day the backend accepts a JSON body.

Verified against AWS's `ChangePassword` reference rather than taken on trust:

| | |
|---|---|
| Endpoint | the same `https://cognito-idp.<region>.amazonaws.com/` the module already uses |
| Header | `X-Amz-Target: AWSCognitoIdentityProviderService.ChangePassword` |
| Body | `AccessToken` (required), `PreviousPassword`, `ProposedPassword` — max 256, pattern `[\S]+` |
| Client credentials | **none**: no `ClientId`, no `SecretHash`. It is authorised by the access token alone |
| Scope | the token must carry `aws.cognito.signin.user.admin` |
| Success | `200` with `{}` |

The scope is the one thing that could have stopped this. Tokens from `InitiateAuth` — which is how
`/api/auth/login` signs people in — carry `aws.cognito.signin.user.admin`; only hosted-UI OAuth
tokens with explicit scopes can lack it. Google sign-in gets its tokens from the backend's
`googleSignIn`, which returns pool tokens the same way. **Nothing blocks the route.** Whether a
*federated* account can change a password at all is a different question, answered in §5.

`ChangePassword` does not revoke tokens, so the session survives the change and nobody is signed
out. (A password *reset* does revoke, which is why 1.1's flow ends at `/login`.)

---

## 2. Routes

All under the `(main)` shell except the last.

| Route | Group | What |
|---|---|---|
| `/settings` | `(main)` | the menu. Already exists with Log out only; this replaces the `AppOnlyState` |
| `/settings/password` | `(main)` | change password |
| `/settings/privacy` | `(main)` | User Privacy |
| `/settings/blocked` | `(main)` | Blocked Users |
| `/settings/saved` | `(main)` | Saved Events |
| `/settings/wallet` | `(main)` | `AppOnlyState` — ticket 5.1 |
| `/settings/memberships` | `(main)` | `AppOnlyState` — ticket 4.3 |
| `/settings/delete-account` | `(focus)` | the delete flow. iOS presents it as a `fullScreenCover` with an X; `(focus)` is that, and a destructive task should not sit beside the tab bar |

Every one needs a session. `(main)`'s layout already sends signed-out visitors away; each page is a
server component that reads nothing it may not show.

**Edit Profile points at `/profile/edit`** (ticket 1.8), which does not exist. Left as a live link
on the owner's instruction; it lands on `(main)`'s designed 404 through the `[...missing]`
catch-all, inside the shell. Nothing of 1.8 is built here.

**No ADMINISTRATOR section.** iOS has Appeals and Blocked From App behind
`userRole == .ADMINISTRATOR` (`UserSettingsView.swift:52-61`). CLAUDE.md: hide every ADMINISTRATOR
section. Not built, not routed, not mentioned in the UI.

### `/api` routes

Domain `users`, under `/api/users/me` (the signed-in person's own data, per ARCHITECTURE §3).

| Route | Method | Backend | Rate limit | Notes |
|---|---|---|---|---|
| `/api/users/me/password` | POST | **Cognito `ChangePassword`** | 5/min per person | §5 |
| `/api/users/me/privacy` | PATCH | `updatePrivacy` | 20/min | |
| `/api/users/me/blocked` | GET | `getBlockedUsers` | 60/min | |
| `/api/users/me/blocked/[userId]` | DELETE | `removeBlock` | 20/min | |
| `/api/users/me/saved` | GET | `getUserSavedPosts` | 60/min | |
| `/api/users/me/delete` | POST | `hasPaidPosts` → `submitAccountDeletionFeedback` → `deleteUser` | 5/min | §8 |

`forwardMessage: false` on all six: none of these backend messages is written for the person. Each
answers a minimal typed body and inherits `Cache-Control: private, no-store`.

**One change to a shared piece.** `defineRoute`'s `auth: "user"` context gains
`accessToken: string` (the session's, which it already holds to build `api`). The password route
needs it for Cognito's `AccessToken` field, and re-reading the session cookie inside a handler
would duplicate `lib/auth/cookies`' ownership of it. Additive: no existing route changes. Ticket
7.1's `/api/realtime/token` wants the same thing.

---

## 3. Server reads

`features/settings/server/me.ts` (`server-only`): `getSettingsUser()` → `serverApi().users.getUserInfo(sub)`,
returning only what a page needs — `firstName` for the delete confirmation, the two privacy flags
for the privacy form, `id` for the "Hosted" badge on saved tiles. Passed as props, so the privacy
radios and the delete headline are right at first paint and have no loading state at all (0.5's
rule: read a signed-in visitor's own state on the server).

After a successful privacy save the browser invalidates `userKeys.me()`, so the shell's `useMe()`
does not keep stale flags.

New keys in `lib/query/keys.ts`: `userKeys.blocked()`, `userKeys.saved()`.

---

## 4. `/settings` — the menu

iOS's five sections (`UserSettingsView.swift:28-156`), in iOS's order, as `Section` cards holding a
flush `<ul>` of rows (`Card as="ul"` with no padding, hairline dividers). Row labels verbatim.

**Profile**
| Row | Icon | Goes to |
|---|---|---|
| Edit Profile | `user` | `/profile/edit` (1.8) |
| Change Password | `lock-closed` | `/settings/password` — §0 note 9 |
| Saved Events | `bookmark` | `/settings/saved` |
| Wallet | `credit-card` | `/settings/wallet` |
| My Memberships | `star` | `/settings/memberships` |
| User Privacy | `eye` | `/settings/privacy` |
| Blocked Users | `no-symbol` | `/settings/blocked` |

**Togeda** — Website (`globe-alt`, external), Instagram (`camera`, external), Contact us
(`envelope`, `mailto:`), App Feedback (`chat-bubble-left-right`, `mailto:`).
**About** — Privacy Policy (`document-text`, external), Terms of Use (`document-text`, external).
**More** — Log out (the existing `LogOutButton`, untouched), Delete Account (`trash`, red).
**Then** the logo and `Version 0.1.0`.

**Look.** iOS's `SettingsLabel` puts a white glyph on a coloured rounded square — rainbow iOS
Settings. Not copied: the design system is monochrome with semantic tints, and SwiftUI layout is
never copied literally. Rows reuse the chip the shipped `LogOutButton` already draws
(`h-8 w-8 rounded-full bg-fill text-fg-muted`), so the new rows and the old one match. Delete
Account alone takes a red tint, as iOS tints its title red. Rows that leave the app end in
`arrow-top-right-on-square`, which is iOS's `opensOutside` arrow.

**Version.** iOS prints `Version <short> (<build>)` plus a ` · review` suffix on review builds
(`UserSettingsView.swift:289-300`). The web has no build number and one environment, so it prints
`Version <package.json version>`. Read through `lib/config/version.ts`, a server-only one-liner over
the real `package.json`, so it cannot drift.

**`mailto:` instead of a mail sheet.** iOS uses `MFMailComposeViewController` and shows an alert
("No Email Accounts … contact us at info@togeda.net") when no account is set up. The browser has no
equivalent signal, so the rows are plain `mailto:` links and the alert has no web counterpart. App
Feedback keeps iOS's subject, `App Feedback from the Togeda App`; Contact us sends none, as iOS
sends none. Both to `info@togeda.net`.

`isSupportNeeded`, iOS's flag for opening Settings straight into the mail composer, has no caller
worth porting: nothing on the web deep-links into a mail sheet.

---

## 5. `/settings/password`

Three fields (`ChangePasswordView.swift`), headline "Change your password.":
Old Password · New Password · Confirm New Password, one show/hide eye governing all three, as iOS.

**Rules.** `lib/validation/password.ts`, which 1.1 already wrote for this: its header says
"Ticket 1.10 moves Change Password onto this module". iOS's `ChangePasswordView` still carries the
stale 2024 `[!@#$&*]` set that register and reset replaced in `5c519e9`; we use the wide 30-character
class the current screens enforce. That decision was taken in 1.1 and is only being honoured here.

Submittable when `passwordsMatch(new, confirm)` **and** `isAcceptablePassword(new)` **and**
`old !== new`. The button is `softDisabled` until then: pressing it reveals the warnings instead of
dead-ending, which is what iOS's `disableWithOpacity` + `onTapGesture` amounts to (1.1's pattern).

Warning precedence, iOS's order with the inverted test fixed:
1. `new !== confirm` → "The two passwords do not match."
2. the route's message
3. `new === old` → "The new password must be different than the old one."

**Cognito codes** → `changePasswordRefusal(code)`, added beside the other five mappings in
`features/auth/logic/cognito-errors.ts`. iOS forwards the backend's flattened sentence here, so
there is no iOS string to port for most of these and the copy is marked web-only, as 1.1 marks its
own.

| Code | Copy |
|---|---|
| `NotAuthorizedException` | "Your current password isn't right." |
| `InvalidPasswordException` | `PASSWORD_RULES_MESSAGE` |
| `PasswordHistoryPolicyViolationException` | "You've used that password before. Please choose a different one." |
| `LimitExceededException`, `TooManyRequestsException` | the shared `RATE_LIMITED` |
| `PasswordResetRequiredException` | the shared `NEEDS_RESET`, "This password needs resetting. Use Forget Password? to set a new one." (iOS's button name) |
| anything else | `null` → the route's fallback, "Couldn't change your password." Never Cognito's text |

`NotAuthorizedException` is ambiguous: Cognito also answers it for an invalid access token, and for
an account with no password at all. "Your current password isn't right." is the overwhelmingly
likely reading — `defineRoute` has just verified the JWT and the middleware refreshes it — and a
federated account is the §9 note below. Commented in place.

**Federated accounts.** iOS shows Change Password to everyone, including Google and Apple accounts,
which have no password in the pool; tapping it there fails with a raw error. The web keeps iOS's
unconditional row (parity) but the failure now reads as copy rather than a stack trace. Gating it
properly needs `isUserRegisteredFromThirdParty`, an extra backend call on the settings page for a
row 1.8 will move anyway — noted for 1.8, not built.

**Success** is an inline designed state: `SuccessCheck`, "Password changed", and a link back to
Settings. Not a toast: iOS pops the screen, and a toast rendered by the page unmounts the moment we
navigate, so the person would see nothing. The session stays valid (§1).

---

## 6. External and `mailto:` links

`lib/links/legal.ts` already holds `PRIVACY_POLICY` and `TERMS_OF_USE`, ported from `TogedaLinks`.
It gains `WEBSITE` (`https://www.togeda.net/`) and `INSTAGRAM`
(`https://www.instagram.com/togeda_net/`), and `SUPPORT_EMAIL` (`info@togeda.net`). iOS's `discord`
link is in `TogedaLinks` but its row is commented out (`UserSettingsView.swift:78-83`) — dead in
iOS, so not ported.

Every external row: `target="_blank"` with `rel="noopener noreferrer nofollow"`. On the off-platform
guard, see §0 note 8 — these are first-party links, the guard is for user content, and no matcher
exists before 5.3. Worth noting that `instagram.com` *is* in the bundled rule list, but only for
`/direct/` and `/j/`; `/togeda_net/` would not match it even if the guard ran here.

---

## 7. `/settings/saved`

`usePagedList` over `GET /api/users/me/saved`, **page 15** (`PagedListViewModel`'s default, which
`BookmarkedEventsView` takes).

A grid of tiles: 2 columns on a phone (iOS's `LazyVGrid`), 3 from `md`, 4 from `lg`. Each tile links
to `/event/[eventId]`, which exists.

**`SavedEventTile`** is a port of iOS `EventComponent` (`Core/ProfileView/View/Components/EventComponent.swift`):
a 2:3 photo with a bottom gradient and, over it, "Hosted" when `owner.id` is yours, the owner's
name, the title at two lines, then calendar + date (or **"Ended"** in red when `status` is
`HAS_ENDED`, or **"Anyday"** when there is no `fromDate`), participants `count` or `count/max`
through `formatBigNumbers`, and `locationCityAndCountry`.

It lives in `features/settings/components/`, not `components/entity/`, because only one feature
needs it today — CLAUDE.md's rule is that the **second** caller makes it shared. 1.7's profile grid
and 4.4's club events are the likely second and third; whoever gets there moves it to
`components/entity/EventTile.tsx`. Noted in the feature README. It is **not** 2.1's `EventCard`,
which is a port of the much larger `PostCell`.

**States.** Skeleton tiles in the real grid while page 0 loads; `EmptyState` with 🔖's counterpart
icon `bookmark`, title "No saved events yet" (iOS's exact words); "No more posts" under the last
page, as iOS; Load more as a manual retry after a failed page, which `usePagedList` already does.

`EmptyState.message` becomes optional — iOS's saved empty state is a title and nothing else, and
inventing a second sentence would not be iOS's copy. A required prop going optional breaks no
caller.

---

## 8. `/settings/delete-account`

The most dangerous screen in Stage 1. iOS's flow (`UserSettingsView.swift:156-266`), in order:

1. Headline: "Once you click 'Delete Account' your account will be permanently removed and cannot
   be recovered."
2. "Before you go, would you share why you're deleting your account?" over a textarea, placeholder
   "(Optional) Your feedback helps us improve :)", 10 rows.
3. "Write '{FirstName} Delete' to confirm your request." over a field, placeholder
   "{FirstName} Delete".
4. The paid-events warning, once the check has refused:
   "You currently have one or more active paid events. Please complete them before proceeding."
5. "Delete Account", red, disabled until the typed text equals `{firstName} Delete`.

**The comparison is exact** — `deleteAccText != "\(user.firstName) Delete"`, case-sensitive and
untrimmed. Ported exactly, and **checked again on the server**, because a client-only gate is not a
gate (CLAUDE.md: never trust the browser for identity or permissions).

**One route, `POST /api/users/me/delete`**, body `{ confirmation, feedback }`, so the order cannot
be driven apart and `hasPaidPosts` cannot be skipped:

1. read the user (`getUserInfo`) for `firstName` and the support block;
2. `confirmation === "${firstName} Delete"` or **400** `{ code: "ConfirmationMismatch" }`;
3. `hasPaidPosts` → `data === "true"` → **409** `{ code: "HasPaidPosts" }` with iOS's warning. iOS
   parses the string the same way (`Bool(response.data)`), and checks it on the press, not on load,
   so the answer is fresh;
4. if `feedback` is non-empty, compose the support block and `submitAccountDeletionFeedback`
   — **best effort**: a failure is logged and the deletion goes on (§0, the iOS bug);
5. `deleteUser`;
6. revoke the refresh token with Cognito, best effort, and clear the session cookies on the
   response, so the browser is signed out by the same answer that deleted the account.

The browser then calls `signOut()` (local state, retired keys) and `router.replace("/")`.

**The support block is composed on the server**, from the person's own profile and the request's
`User-Agent`:

```
<their feedback>

---------------------------------
Name: …        Email: …      User ID: …
Gender: …      Years: …      City: …      Country: …
App: Togeda Web <version>    Device: <User-Agent>
---------------------------------
```

iOS builds the same list in the client. Server-side is better here: the browser never needs the
person's email, gender or birth date to send feedback, and `lib/format` already has nothing to do
with it. The `User-Agent` stands in for iOS's device model; it is already on every request to the
backend, so it discloses nothing new.

`AccountDeletionFeedbackDto.feedback` is `maxLength: 2000`. The textarea is capped at **1500**
characters (counter shown), which leaves room for the block; the composer also slices, so a
hand-made request cannot overflow it either. iOS has no cap and overflows (§0).

**A confirmation on top of the typed phrase?** No. Typing `{FirstName} Delete` *is* the designed
confirmation, and it is a far stronger one than a dialog; a dialog after it would be theatre. The
screen itself is the confirmation step.

---

## 9. `/settings/privacy` and `/settings/blocked`

### Privacy

Two native radio groups in a `<form>` — Everyone / Friends Only — each option with iOS's
description beneath it, verbatim:

| Group | Option | Description |
|---|---|---|
| "Who can see your events:" | Everyone | "All users can see the events on your profile." |
| | Friends Only | "Only your friends can see the events on your profile." |
| "Who can see your clubs:" | Everyone | "All users can see the clubs on your profile." |
| | Friends Only | "Only your friends can see the clubs on your profile." |

Native radios, not a hand-rolled listbox: arrow keys, `name` grouping and labels come free. Save is
disabled until something changed (iOS's `hasChanges`) and shows a spinner while saving (iOS's
`isSaving`).

**Two deliberate differences.** iOS calls `userPrivacyPatch` with `try?`, throwing the error away,
and pops two screens whether or not it worked — a silent failure that leaves the person believing a
setting changed. The web shows a visible failure with the Save button live again (CLAUDE.md: every
failure path ends in a designed state). And it **stays on the page** with a success toast and the
baseline reset, rather than iOS's `removeLast(2)`: a toast rendered by this page would unmount the
instant we navigated, so going back would show no confirmation at all.

### Blocked

`usePagedList` over `GET /api/users/me/blocked`, **page 15**. Each row: `Avatar` + "FirstName
LastName" + an "Unblock" pill.

- Unblock asks first — `ConfirmDialog`, "Unblock {first name}?", "They'll be able to find your
  profile and message you again.", Unblock / Cancel. iOS unblocks on one tap with no confirmation;
  this is a deliberate web addition, on the ticket's instruction that every destructive action gets
  a designed confirmation. Removing a protection the person set up on purpose, from a 44-px target
  on a phone, is worth one question.
- On success the row goes, as iOS does, by id in a local `removed` set — not `refreshPagedList`,
  which would throw away every page after the first and the person's place in the list.
- On failure: an error toast, the row stays, the button is live again.
- The name is **not** a link. iOS pushes the profile; `/user/[userId]` does not exist on the web
  yet (6.1 is the first ticket to route under it), and a link to a 404 is worse than text.
- Empty state: `no-symbol`, title "No blocked users yet!", message "Maybe everyone's just really
  nice... for now." — iOS's one sentence, split at its own punctuation, nothing reworded.

---

## 10. New and changed shared pieces

| Piece | Change |
|---|---|
| `lib/http/defineRoute.ts` | `accessToken` on the `auth: "user"` context (§2) |
| `components/ui/EmptyState.tsx` | `message` optional (§7) |
| `components/ui/Icon.tsx` | adds `user`, `bookmark`, `globe-alt`, `document-text`, `chat-bubble-left-right` |
| `lib/links/legal.ts` | adds `WEBSITE`, `INSTAGRAM`, `SUPPORT_EMAIL` |
| `lib/config/version.ts` | new: `APP_VERSION` from `package.json` |
| `lib/query/keys.ts` | adds `userKeys.blocked()`, `userKeys.saved()` |
| `lib/app-api/users.ts`, `schemas/users.ts`, `types/users.ts` | new `usersApi` domain |
| `lib/api/services/users.ts` | adds `getBlockedUsers`, `removeBlock`, `getUserSavedPosts`, `updatePrivacy`, `hasPaidPosts`, `deleteUser`, `submitAccountDeletionFeedback` |
| `lib/auth/cognito.ts` | adds `cognitoChangePassword` |
| `features/auth/logic/cognito-errors.ts` | adds `changePasswordRefusal` |
| `src/test/api-routes.test.ts` | the six new routes and their client calls |

`submitAccountDeletionFeedback` is tagged `email-controller`, a tag with no service file yet →
`lib/api/services/email.ts`, registered in `createTogedaApi`.

**No new dependency.** **No `Switch`**: §0 note 2 — the privacy screen is radios. `TextArea` is
needed once, for the delete feedback, and 1.6 is where the ROADMAP puts it; a single local
`<textarea>` in the delete form is cheaper than forking a primitive another unmerged branch is
already building.

---

## 11. Tests

Vitest, pure logic only. iOS has no `UnitTests/*Tests.swift` for any of these screens, so the cases
come from this spec.

- `features/settings/logic/delete-confirmation.test.ts` — the exact-match rule: the phrase, wrong
  case, trailing space, empty, a one-word first name, a first name with a space.
- `features/settings/logic/support-block.test.ts` — the composed block: every field present, missing
  city/country, feedback sliced to the cap, the whole block under 2000.
- `features/settings/logic/paid-posts.test.ts` — `"true"` blocks, `"false"` allows, and anything
  else (`""`, `"TRUE"`, nonsense) does **not** block, matching Swift's `Bool(_:)`, which returns nil
  for everything but `"true"`/`"false"`.
- `features/auth/logic/cognito-errors.test.ts` — the new `changePasswordRefusal` rows, including
  that an unmapped code returns `null` and that Cognito's own message never comes back.
- `features/settings/logic/privacy.test.ts` — flags → options and back, and `hasChanges`.

Plus the repo's own gates: `architecture.test.ts`, `api-routes.test.ts`, `design-system.test.ts`.

---

## 12. QA plan, and what cannot be verified

The app points at the **production** backend and the owner is signed in to their real account.

**Read-only, against production:** the `/settings` menu at all three widths, every link target, the
version, `/settings/saved` (the owner's real saved events, paging and empty state),
`/settings/blocked` as a display, `/settings/privacy` rendering the owner's real current values
without saving, `/settings/delete-account` rendering with the owner's real first name and its button
staying disabled until the phrase matches.

**Against a stub backend only, never production** — the 1.6 pattern from the shared notes: a Node
stub on another port with `BACKEND_URL` pointed at it, which doubles as a cookie setter, plus
`/qa/<switch>` routes to flip answers:

| Path | Why it cannot touch production |
|---|---|
| change password, success and every Cognito refusal | would change the owner's real password |
| privacy Save | would change the owner's real privacy settings |
| unblock | would unblock a real person on the owner's account |
| delete account: the `hasPaidPosts` block, the feedback send, the delete itself | `deleteUser` is irreversible |

The stub needs: `GET /users/{id}`, `GET /users/blockedUsers`, `DELETE /users/blockUser/{id}`,
`GET /users/savedPosts`, `PATCH /users/privacy`, `GET /users/posts/paid`,
`POST /email/accountDeletionFeedback`, `DELETE /users/`. Cognito's `ChangePassword` is not the
backend, so the password route is exercised by pointing its endpoint at the stub as well.

**What will remain unverified, and will be reported as such:** that the real
`POST /users/changePassword`-free path actually changes a real Cognito password, and that
`deleteUser` really deletes. Both need a write we are not allowed to make. Unit tests and the stub
cover the branching; the live calls do not get a run.

Keyboard pass on every screen at 390×844, 768×1024, 1280×800: tab order, the radio groups' arrow
keys, the `ConfirmDialog`'s focus trap and return, the eye toggle, and every focus ring visible.

---

## 13. Out of scope

Ticket 1.8 (Edit Profile and everything under it), 5.1 Wallet, 4.3 My Memberships, 6.1 `/user/[id]`,
5.3's `LinkGuard`, 2.1's `EventCard`, the ADMINISTRATOR screens, and `features/profile/` or
`/profile` routes, which ticket 1.7 owns and this ticket does not touch.

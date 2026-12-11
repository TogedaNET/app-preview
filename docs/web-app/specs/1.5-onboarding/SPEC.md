# Onboarding: iOS → web

iOS `b22554b` on `main` · web `bfcb244` on `claude/1-5-onboarding-97ec95` (cut from `web/1.1-auth-pages`) · 2026-12-08 · size **L**

Both repos clean at those SHAs. Ticket **1.5 `onboarding`** (ROADMAP § 1.5).

> **Build order.** This ticket needs 1.1 **and** 1.3 **and** 1.4 on one base, and none of the three is merged.
> 1.3 and 1.4 branch off `feature/web-app`, not off 1.1, and each deletes a hook that 1.1's
> `ProfileSetupModal` imports. See § Branch merge, which this ticket resolves.
>
> It does **not** need 1.2. Ticket 1.2 (Apple sign-in, spec-only, blocked on B1) hands onboarding the
> person's first and last name in an httpOnly cookie; 1.5 owns reading, using and deleting it. The two
> halves are built independently against the contract in § Apple's name, and neither assumes the
> other exists.

## Context

A brand-new Togeda account has an authenticated session and nothing else: no name, no birth date, no
city, no photo, no interests. Until it has them the backend answers `hasBasicInfo: false` and the
account cannot usefully do anything — join an event, appear in a list, open a chat.

On iOS the fix is a pushed stack of eight screens that the app shows **instead of** the tab bar
(`ContentView.swift:41-42`, state `.authenticatedNoInformation`). Finishing it calls `addBasicInfo`
and the app re-checks and switches to the main view.

On the web the same eight steps become `/onboarding`, and `(main)` gets the gate it does not have
today. This is also the ticket that deletes the last of `AuthModal`: 1.1 kept its About-you step
alive as `ProfileSetupModal` only because `/onboarding` did not exist yet, and that component asks
for one photo and no interests while **inventing** the rest (a random phone number, five
hard-coded interests, the occupation "Work", a stock photo URL). Every account created on the web so
far carries that invented data. 1.5 is what makes a web sign-up produce a real profile.

1.7 (the Profile tab) depends on this ticket, and 1.8, 1.9 and 1.10 depend on 1.7, so it is the gate
for the rest of Stage 1.

## iOS sources read

| File | What it decides |
|---|---|
| `App/View/ContentView.swift:30-45` | the gate: `.authenticatedNoInformation` shows registration instead of the app |
| `App/ViewModel/ContentViewModel.swift:240-380` | `hasBasicInfo()` decides the state; 2 attempts, 500 ms apart, then the session is cleared |
| `Authentication/Registartion/ViewModel/RegistrationViewModel.swift` | the answers, `addUserInfoModel()` (the exact body), the photo upload, `EmailSubscriptionChoice` |
| `…/View/RegistrationFullNameView.swift` | step 1, the Apple pre-fill, the Log Out escape |
| `…/View/RegistartionAgeView.swift` | step 2, the DD/MM/YYYY fields and auto-advance |
| `…/View/RegistrationGenderView.swift` | step 3, two options, the **checkbox** for "visible" |
| `…/View/RegistrationLocationView.swift` | step 4, city search, the "pick, don't type" rule |
| `…/View/RegistrationOccupationView.swift` | step 5, the ≤50 limit and the autocomplete |
| `…/View/RegistrationPhotosView.swift` | step 6, ≥1 photo, upload on Next |
| `…/View/RegistartionInterestsView.swift` | step 7, 5–20, the six sections, the button's counting label |
| `…/View/RegistrationRefferalCodeView.swift` | step 8, the submit, the subToEmail read and clear |
| `Components/RegistrationStepProgressBar.swift:61-237` | the 8-step bar and its per-step icons |
| `Helpers/Checkers.swift:10-66, 96-113` | `validDate`, `hasAge`, `validAge`, `containsOnlyLetters` |
| `Helpers/DateHelpers.swift:167-175` | `birthDayFromStringToUTCNoonDate` |
| `Helpers/StringHelpers.swift:147-` | `trimAndLimitWhitespace` |
| `Models/Interests.swift:36-191` | the 129 interests in 9 lists |
| `Constants/GeneralData.swift:40-269` | the 152 occupations |
| `Components/PhotosView/ViewModel/PhotoPickerViewModel.swift:113-175` | `saveImages` / `imageCheckAndMerge` (and the append bug, Rule 29) |
| `Services/APIClient.swift:415-417, 524-562` | `hasBasicInfo`, `addUserInfo` and which failures forward a message |

Also read: **ticket 1.2's spec** (`ios-port/apple-sign-in/SPEC.md` in the `1-2-apple-sign-in-d67a2c`
worktree), Rules 7–8, its phase 2 and its §14 — the far end of its Apple-name cookie falls on this
ticket (§ Apple's name).

Commits read in full:
- `36506b6` (2026-11-02) — "send the birth date as noon UTC so it keeps its day in every time zone". The reason for Rule 9.
- `0940fab` (2026-04-23) — "remove phone from registration, new refferal code view". `RegistrationNumberView` is dead.
- `13b2080` (2025-08-20) — "only string on name validation". The origin of Rule 3.
- `6e193f8` (2025-10-10) — "new occupation picker in registration"; also the `hasBasicInfo` double-call fix.
- `569faf6` (2026-07-01) — Tenjin `sign_up` fires on referral-code completion. Analytics; no web equivalent.
- `86c803e` (2026-12-02) — the email-updates choice. Already ported by 1.1.

Unit tests: only `UnitTests/EmailSubscriptionChoiceTests.swift` touches this area, and 1.1 ported it
(`src/features/auth/logic/email-subscription.test.ts`). **None of the eight steps' rules has an iOS
test**, so every rule below gets Vitest cases written from this spec (skill § 9).

No iOS memory and no backend ticket covers onboarding. B4 is open and relevant (§ B4).

## Glossary

| Term | Meaning |
|---|---|
| **basic info** | the profile `addBasicInfo` creates. `hasBasicInfo` is the backend's one-boolean answer. |
| **step** | one of the eight questions. Step *n* is iOS's `RegistrationEmojiProgressBar(currentStep: n)`. |
| **the gate** | what sends a signed-in person with no basic info to `/onboarding`. |
| **answers** | everything the eight steps collect, held in memory until step 8 submits. |
| **picked place** | a city the person chose from the suggestion list. Typed text alone is not one. |

## Web-fit check

| Piece | Verdict | Web approach |
|---|---|---|
| 8 steps, iOS order, progress bar, per-step back | port as is | one route, eight step components |
| iOS `NavigationStack` push per step | adapt | one route, the step in the URL via `history.pushState`, so browser Back steps back (§ Web flow) |
| Log Out escape on every step | port as is | `ConfirmDialog` + `useSession().signOut()` |
| Name ≥3, letters only | port as is | `src/lib/validation/profile.ts` |
| Apple's first and last name pre-fill step 1 | substitute | iOS keeps them in app-wide state; the web cannot, so 1.2's route writes them to an httpOnly cookie and **this ticket reads it on the server, pre-fills, and deletes it on submit** (§ Apple's name) |
| Birth date DD/MM/YYYY, ≥18, ≤120, noon UTC | port as is | same module; three numeric fields with auto-advance |
| Gender (two options) + "visible" **checkbox** | port as is | a `Checkbox` primitive, **not** `Switch` (§ Reuse) |
| City, city + country, must be picked | port as is | 1.4's `PlaceSearch mode="cities"` — **its first screen** |
| Occupation ≤50 with autocomplete over 152 entries | port as is | `Field` + a filtered listbox |
| Photos ≥1 of 6, crop, reorder | port as is | 1.3's `PhotoPicker` (6 slots) + `useUpload` — **its first 6-slot screen** |
| Interests 5–20, six sections, search | port as is | a selectable `Tag`; the six category colours drop (§ Adaptation) |
| Referral code, optional | port as is | `Field`, uppercased |
| Submit → `addBasicInfo` | port as is | `POST /api/users/me/profile` **already exists** (1.1) |
| The gate (`hasBasicInfo`) | port as is | `(main)/layout.tsx` server redirect + the client one for in-place sign-in |
| iOS clears the session after 2 failed `hasBasicInfo` attempts | adapt | the web **fails open** (Rule 32): a backend blip must not sign people out |
| Phone-number step (`RegistrationNumberView`) | out of scope | dead on iOS since `0940fab`; ROADMAP § Not on the web |
| Tenjin `sign_up` event | out of scope | no attribution SDK on the web |
| Haptics on each step (`UIImpactFeedbackGenerator`) | out of scope | nothing on the web |
| `deviceType: .IOS` | **blocker (cosmetic)** | the enum has no `WEB`; the web sends the field not at all (§ B4) |
| Live city search | **blocker (operational)** | `/api/places/*` answer 503 until the owner enables Places API (New) and sets `GOOGLE_MAPS_SERVER_KEY`. Step 4 cannot be completed, so **nothing can be submitted**, in QA or in production, until that key exists. The code and its tests do not wait on it. |

## Behaviour

### The flow (`/onboarding`)

- **Entry points**
  - the gate, from any `(main)` page (hard load or refresh);
  - the client gate, right after an in-place sign-in that created a brand-new account (`AuthDialog`
    on the event page, the club page and the two join sheets);
  - typing the address. A person who already has basic info is sent to `safeReturnTo(returnTo)`
    instead — the same shape as `redirectIfSignedIn` on the four `(auth)` pages, with the opposite
    condition, so it is its own small server helper; a signed-out visitor goes to
    `/login?returnTo=/onboarding` through `SIGNED_IN_PATHS`.
- **Who sees it:** a signed-in person whose `hasBasicInfo` is false. Nobody else can stay on it.
- **Walkthrough:** eight steps, `Next` on each, `Submit` on the eighth. A step's `Next` is
  `softDisabled` until its answer is valid, so pressing it reveals the warning instead of
  dead-ending — iOS's `disableWithOpacity` + `onTapGesture` exactly (1.1 built `softDisabled` for
  this). Back goes to the previous step; on step 1 it asks to log out.
- **States**
  | State | Treatment |
  |---|---|
  | loading | none: the answers start empty, nothing is fetched. The gate's read happens before the page renders. |
  | processing | step 6 while photos upload ("Uploading photos…", the picker `disabled`); step 8 while submitting (`Button loading`, label "Submit") |
  | empty | n/a |
  | error | per step: the warning line under the field — iOS's `WarningTextComponent` becomes `Field`'s `error` slot, which already wires `aria-invalid` and `aria-describedby`. A warning that belongs to the step rather than to one field (gender, photos, interests) is a `Banner tone="error"`, which carries `role="alert"`. Step 8's submit failure is a `Banner` above Submit, with Submit still pressable. |
  | success | the flow leaves for `safeReturnTo(returnTo)`; the `me` query is invalidated and `router.refresh()` re-runs the gate, which now passes |
  | disabled | every `Next` is `softDisabled`, never `disabled` — iOS always has something to say |
  | signed out | the session is gone mid-flow: the submit's 401 signs the person out and goes to `/login` (`ProfileSetupModal`'s existing 401 branch) |
  | removed / blocked | an account block (403 + `caseId`) on submit is `defineRoute`'s job → `/blocked` (1.6). Event and club bans cannot occur here. |
  | not found | n/a — no entity is addressed |
  | dormant on prod | n/a: `addBasicInfo`, `hasBasicInfo` and `generatePresignedPutUrl` are all on prod (api-map.md) |
  | cold open | `/onboarding?step=5` opened in a fresh tab holds no answers, so it replaces the URL with step 1 (Rule 31) — the same treatment 1.1 gave a cold-opened `/verify` |
- **After it's done:** `userKeys.me()` is invalidated, `router.refresh()` re-runs the `(main)` gate,
  and the person lands on `returnTo` (default `/`).

### Step 1 · Name

Two fields, `First Name` and `Last Name`. Enter in the first moves to the second; Enter in the
second submits the step. Trimmed on `Next` (iOS trims there, `RegistrationFullNameView.swift:90-91`).
Back on this step opens the Log Out dialog, because there is nowhere behind it.

Both fields arrive **pre-filled** for someone who registered with Apple and empty for everyone else,
which is almost everyone (§ Apple's name). A pre-filled name is editable like any other, and once it
is edited the cookie no longer matters — the body always carries what the fields hold.

### Step 2 · Birth date

Three numeric fields `DD` `/` `MM` `/` `YYYY`. Two digits in `DD` move focus to `MM`, two in `MM` to
`YYYY`; each field drops anything past its length (2, 2, 4) and anything that isn't a digit.

### Step 3 · Gender

Two full-width buttons, `Male` and `Female`; the chosen one is `bg-primary text-on-primary`. Below
them a checkbox, ticked by default, "Make my gender visible to others."

### Step 4 · City

1.4's `PlaceSearch mode="cities"`. Picking a row fills the field with the place's own name, which in
cities mode is already "City, Country". `Next` needs a **picked** place: typing "London" and pressing
Next shows the warning (iOS's own rule, and iOS's bug there is fixed — Rule 13).

While `GOOGLE_MAPS_SERVER_KEY` is missing the list shows "Couldn't search right now" and the step
cannot be passed. Nothing in this ticket can work around that.

### Step 5 · Occupation

A single field with a filtered list of the 152 bundled occupations under it, open while the field has
focus and the typed text is not exactly one of them. Free text is allowed: the list is a suggestion,
not a constraint (iOS `RegistrationOccupationView.swift:130`).

### Step 6 · Photos

1.3's `PhotoPicker` at its default six slots. Each cropped photo uploads immediately, keyed by its
`PickedPhoto.id`, into `togeda-profile-photos` through `/api/uploads/presign` — 1.3's own pattern
(`AuthModal.tsx:134-167` on `web/1.3-media`), not iOS's upload-on-Next, which has the append bug of
Rule 29. A failed photo gets "Try again" and only the failures go up again. `Next` needs at least one
photo **with a URL**.

### Step 7 · Interests

A search field, then six sections of chips. Tapping a chip selects or deselects it; at 20 selected,
further taps do nothing (iOS `InterestCategorySection:244`). The button counts: "Select at least (5)",
"Select at least (3/5)", "Next (7/20)". Search filters all nine source lists by a
case-insensitive substring of the name, and a section with no matches disappears, heading included.

### Step 8 · Referral code

A ticket icon, "One Last Thing", the explanation, one centred field, the footnote, and **Submit**.
Empty is normal: the field is optional and the code is simply left out. Submit sends the whole body.

## Rules

Every rule gets Vitest cases (there are no iOS tests to port). `file:line` is the iOS source.

**Name**
1. First and last name are each at least 3 characters after trimming — `RegistrationFullNameView.swift:103`.
2. Both are trimmed of leading and trailing whitespace before they are checked and before they are sent — `:90-91`, `RegistrationViewModel.swift:25-26` (`trimAndLimitWhitespace`).
3. A name may contain **letters, combining marks and whitespace only** — `Checkers.swift:96-113` (`^[\p{L}\p{M}\s]+$` after trimming, case-insensitive). So "Anne Marie" passes and "Anne-Marie", "O'Brien" and "Lee2" do not. iOS has a hyphen-and-apostrophe version commented out above it (`:86-92`); the live rule is the one we port. The web's current `containsOnlyLetters` is missing `\p{M}`, so a decomposed "José" fails today — fixed here.
4. Apple sign-in pre-fills both fields when it has them, and only on the first sign-in — `:121-127` (`mainVM.appleSignInInfo`). Nothing else pre-fills. On the web this is Rules 35–38.

**Birth date**
5. The three fields hold digits only, capped at 2, 2 and 4 characters — `RegistartionAgeView.swift:43-92`.
6. A valid date needs **exactly** 2, 2 and 4 digits and must exist in the Gregorian calendar — `Checkers.swift:10-20`. "1/1/2000" is invalid until it is typed as "01/01/2000"; "31/02/2000" is invalid.
7. The person must be 18 or older: the birth date must be on or before today minus 18 years — `Checkers.swift:22-41`.
8. The person must not be older than 120: the birth date must not be before today minus 120 years — `:43-66`.
9. The date is sent as **noon UTC** of that day: `1998-03-14T12:00:00Z` — `DateHelpers.swift:167-175`, commit `36506b6` ("so it keeps its day in every time zone"). The web sends a bare `YYYY-MM-DD` today; that is the thing this rule replaces.
10. Warning order, one at a time: invalid date → under 18 → over 120 — `RegistartionAgeView.swift:100-109`.

**Gender**
11. Exactly one of `MALE` or `FEMALE`; nothing is chosen at the start — `RegistrationGenderView.swift:27-29, 63`. The spec's enum has only these two.
12. "visible" starts **ticked** — `RegistrationViewModel.swift:61` (`visibleGender = true`).

**City**
13. `Next` needs a place picked from the list; typed text is not a place — `RegistrationLocationView.swift:107`. iOS only shows its warning when the field is *also* empty (`:89`), so someone who typed without picking gets a disabled button and no explanation; the web shows the warning in both cases.
14. The picked place is sent as `location` whole: `name`, `address` (empty for a city), `city`, `state`, `country`, `latitude`, `longitude` — `RegistrationViewModel.swift:35-42`. 1.4's `ResolvedPlace` is field-for-field this shape; `address` defaults to `""`.

**Occupation**
15. Required, and at most 50 characters — `RegistrationOccupationView.swift:40-46, 130`. Trimmed before sending (`trimAndLimitWhitespace`).
16. The suggestion list is a case-insensitive substring match over the 152 bundled occupations, and it hides once the text is exactly one of them — `:20-38`.
17. Free text outside the list is accepted — `:130` checks only emptiness and length.
18. iOS's "Please fill in the field" warning is unreachable (`:110` tests `occupations.isEmpty`, the bundled list, not the input). The web shows it when `Next` is pressed with the field empty — the warning iOS plainly meant.

**Photos**
19. At least 1 photo, at most 6 — `RegistrationPhotosView.swift:57`, and the spec's `profilePhotos` (`minItems: 1`, `maxItems: 6`).
20. Photos are sent in slot order, gaps compacted.
21. Every photo is cropped 3:5 and re-encoded to JPEG before upload — 1.3's rules, which also strip EXIF and GPS.

**Interests**
22. At least 5 and at most 20 — `RegistartionInterestsView.swift:152`, and the spec's `interests` (`minItems: 5`, `maxItems: 20`, `uniqueItems`).
23. The cap is enforced by ignoring the tap, not by an error — `:244`. iOS's ">20" warning string is therefore unreachable; see § Exact copy.
24. Identity is the **name**: selecting and deselecting both match on `interest.name` — `:241-246`.
25. Each interest is sent as `{ name, icon, category }` — `RegistrationViewModel.swift:31-33`.
26. The six sections are the nine source lists paired up, in this order and no other — `:56-113`: Sport & Health (`sport`+`health`), Social & Business (`social`+`business`), Entertainment, Technology & Education (`technology`+`education`), Hobby, Extreme.
27. Search filters every list on `name.lowercased().contains(query.lowercased())`; an empty query restores all — `:159-199`.

**Referral code and submit**
28. The referral code is optional and left out of the body when empty — `RegistrationViewModel.swift:43` (`referralCode.isEmpty ? nil : referralCode`). Never sent as `null`: the spec types it as a string.
29. **Not ported — an iOS bug.** iOS uploads every photo again each time step 6's `Next` is pressed and *appends* the URLs (`PhotoPickerViewModel.swift:150`, no reset), so going back to step 6 and forward again duplicates them and can push the array past the backend's 6. The web uploads a photo once, keyed by `PickedPhoto.id`, and keeps one URL per slot.
30. `subToEmail` is **never** in the body the browser sends: the route reads the choice from its own httpOnly cookie, for the account that is signed in, and deletes it (1.1, `src/app/api/users/me/profile/route.ts`). iOS does the same with its keychain — `RegistrationRefferalCodeView.swift:146-153`.

**The flow and the gate**
31. The answers live in memory for the length of the flow. A reload or a cold-opened `?step=n` starts again at step 1 with nothing filled in — the treatment 1.1 chose for `/verify`.
32. The gate asks `hasBasicInfo`. False → `/onboarding`. True → nothing. **A failed read changes nothing** and the page renders. iOS instead clears the session after two failed attempts (`ContentViewModel.swift:326-380`); on the web that would sign people out of pages they can read while signed out, so we fail open and the next load tries again.
33. `/onboarding` is in `SIGNED_IN_PATHS` (its first entry), so a signed-out visit goes to `/login?returnTo=/onboarding`.
34. A person who already has basic info cannot stay on `/onboarding`: they are sent to `safeReturnTo(returnTo)`.

**Apple's name**
35. `/onboarding/page.tsx` reads the Apple-name cookie **on the server** and passes the two names into the flow as its initial values. The cookie is httpOnly, so nothing in the browser reads it; the page sends the names on, not the cookie.
36. The names apply **only to the account the cookie names**, exactly as the email-updates choice does (`emailSubscriptionFor`, 1.1). A cookie with another user id, a malformed one, or none at all means no pre-fill — never a name borrowed from whoever used this browser last.
37. A pre-filled name must be able to pass step 1. 1.2 already trims and drops anything over 100 characters; on top of that, each name is reduced to what Rule 3 allows and pre-fills only if 3 characters or more are left. Anything else leaves that field empty, because a pre-fill the person then has to fix is worse than none. It is rendered as a React text value — never as HTML, like all outside data.
38. `POST /api/users/me/profile` deletes the cookie when it answers, whatever it held and whether or not the names were kept — the same line and the same reason as the email-updates cookie: it belongs to this one profile creation. The route never *reads* a name from it: unlike consent, a name is the browser's to state, and the route validates what it is sent (see § Apple's name).

## Exact copy

Every string verbatim from the Swift source unless the last column says otherwise.

| Where | iOS text | Web text |
|---|---|---|
| step 1 title | `What's your name?` | same |
| step 1 fields | `First Name`, `Last Name` | placeholders unchanged; visible labels "First name" / "Last name" are added, because `Field` requires a real label (1.1's rule) |
| step 1 hint | `That's how the other users will see you in Togeda` | same |
| step 1 error | `Each of the fields has to be at least 3 characters long.` | same |
| step 1 error | `Please use only letters for your name.` | same |
| every step button | `Next` | same |
| back on step 1 | alert `Log Out` / `Are you sure you want logout?` / `Yes` / `No` | title, buttons and the question kept; **"want logout" → "want to log out?"** (a slip, flagged) |
| step 2 title | `What's your birthday?` | same |
| step 2 fields | `DD`, `MM`, `YYYY` | same |
| step 2 hint | `Your age will be visible to others` | same |
| step 2 errors | `Please write a valid date.` · `You must be at least 18 years old.` · `You can't be that old...` | same, with `…` for the ellipsis |
| step 3 title | `What's your gender?` | same |
| step 3 options | `Male`, `Female` | same |
| step 3 error | `Please select your gender.` | same |
| step 3 checkbox | `Make my gender visible to others.` | same |
| step 4 title | `Where are you from?` | same |
| step 4 field | `Search for City` | same |
| step 4 hint | `Please enter both a city and a country (e.g. "London, United Kingdom").` | same, with curly quotes |
| step 4 error | `Plese enter a location before you proceed.` | **typo fixed**: "Please enter a location before you proceed." |
| step 4 search states | — | 1.4's ported strings: "Searching…" · "No cities match “x”" / "Check the spelling or try a nearby town." · "Couldn't search right now" / "Check your connection and try again." · "Choose a city or town." |
| step 5 title | `What do you do?` | same |
| step 5 field | `Occupation` | same |
| step 5 errors | `Please fill in the field` · `Occupation name cannot exceed 50 characters.` | same; the first becomes reachable (Rule 18) and gains a full stop |
| step 6 title | `Add Profile Photos` | same |
| step 6 error | `You have to add at least one profile image.` | same |
| step 6 upload | — | 1.3's strings, pluralised: "Uploading photos…" · "Couldn't upload your photos." · "Try again" |
| step 6 picker | — | 1.3's own: "That photo is over 10 MB. Please pick a smaller one." · "That file isn't an image we can use." · "Only N more photos fit." |
| step 7 title | `What are you interested about?` | same (odd English, but it is the product's) |
| step 7 search | `Search` | same |
| step 7 sections | `Sport & Health` · `Social & Business` · `Entertainment` · `Technology & Education` · `Hobby` · `Extreme` | same |
| step 7 button | `Select at least (5)` · `Select at least (3/5)` · `Next (7/20)` | same |
| step 7 error | `Select at least 5 interests.` | same |
| step 7 error | `Pleas select no more than 20 interests.` | **dropped**: unreachable on iOS (Rule 23) and on the web, and misspelled. Nothing replaces it; the button's count is the feedback. |
| step 8 title | `One Last Thing` | same |
| step 8 subtitle | `If a friend invited you, enter their referral code below. Completely optional — you can skip this anytime.` | same |
| step 8 field | `Enter referral code` | same |
| step 8 footnote | `This won't affect your account — it's just a thank-you to whoever shared Togeda with you.` | same |
| step 8 button | `Submit` | same |
| step 8 failure | the backend's 400 message (`APIClient.swift:541-548`) | our route's `Failed to create profile` — `forwardMessage: false`, see § API |
| top bar | — | "Log out" (the escape, on every step) |

Three changes in all: two typos and one grammar slip, each marked above. Say the word and they ship
as iOS has them.

## API contract

From `api-map.md`: three operations, all on prod, none dev-only, no schema differences.

### `hasBasicInfo`: `GET /users/hasBasicInfo`

- **Used for:** the gate.
- **Web route:** none. A server component reads it through a `features/onboarding/server/` loader
  wrapped in React `cache()`, so a page and its `generateMetadata` share one call. **New service
  function** in `src/lib/api/services/users.ts` (the operation is in the spec but not wrapped).
- **Request:** nothing. The signed-in person comes from the session.
- **Response:** `{ hasBasicInfo: boolean }` → a `boolean`. Nothing reaches the browser.
- **Errors → UI:** any failure → treated as "has basic info", the page renders unchanged (Rule 32).
- **Cost:** a layout is not re-executed on client-side navigation between its own pages, so this is
  one extra backend call per hard page load for a signed-in person, not one per navigation.

### `addBasicInfo`: `POST /users/addBasicInfo`

- **Used for:** step 8's Submit.
- **Web route:** `src/app/api/users/me/profile/route.ts` — **exists** (1.1). Rate limit
  `users:me:profile` 10/min, `auth: "user"`, `conflictIsSuccess: true`. This ticket changes its
  schema (below) and adds one line: it deletes the Apple-name cookie next to the email-updates one
  (Rule 38).
- **Request:** `Schemas["UserDto"]` minus `subToEmail`, validated by `profileRequestSchema`
  (`src/lib/app-api/schemas/auth.ts`). 1.1 left a note there: "Ticket 1.5 owns the rest of these
  fields." The changes:

  | Field | Today | 1.5 |
  |---|---|---|
  | `firstName`, `lastName` | `min(1)` | `.trim()`, `min(3)`, `max(100)`, letters/marks/space (Rule 3) |
  | `birthDate` | `min(1)` | an ISO date-time at noon UTC, 18–120 years ago (Rules 7–9) |
  | `occupation` | `string()` | `.trim()`, `min(1)`, `max(50)` (Rule 15) |
  | `phoneNumber` | **required** `string()` | **removed** — optional in the spec, and iOS sends `nil`. The random 15-digit number the web sends today goes with `ProfileSetupModal`. |
  | `profilePhotos` | `array(string())` | 1–6 entries, each one of our own bucket URLs (`isPhotoUrl`, 1.3) |
  | `interests` | `array({name,icon,category})` | 5–20, unique by name, each bounded |
  | `referralCodeUsed` | `optional` + empty→undefined | unchanged, plus `.trim().toUpperCase()` and `max(50)` |
  | `location` | all fields required | unchanged; the browser sends `address: ""` for a city |
  | `deviceType` | absent | stays absent (§ B4) |

  The schema still `satisfies z.ZodType<Schemas["UserDto"], …>` — the test enforces it.
- **Response to the browser:** `SuccessResponse` (`{ success: true }`). Nothing else.
- **Errors → UI:**

  | Status / code | Meaning | UI |
  |---|---|---|
  | 200 | created | leave for `returnTo` |
  | 409 | a profile already exists | treated as success (`conflictIsSuccess`), same as 200 |
  | 400 | the backend refused the body | `Failed to create profile`, Submit stays pressable |
  | 401 | the session is gone | sign out, go to `/login` |
  | 403 + `caseId` | the account is blocked | `defineRoute` → the client signs out and goes to `/blocked` (1.6) |
  | 429 | over 10/min | the route's own message |
  | 5xx | 502 | `Failed to create profile` with Submit pressable |
  | network | — | `Network error. Please try again.` |

  **`forwardMessage` stays `false`.** iOS forwards only a 400's message, and on the web a 400 means
  our own zod let something through that the backend rejects — not something the person can fix. The
  one case where that could bite is an unknown **referral code**: if the backend rejects one with a
  message written for the person, hiding it leaves them stuck with no clue. Settled in build phase 1
  by submitting a nonsense code against the test backend; if it does come back as a person-facing
  400, the referral step gets a field-level error for it and this line is revisited. Recorded here so
  it is not quietly skipped.
- **Prod:** on prod.

### `generatePresignedPutUrl`: `GET /users/generatePresignedPutUrl`

- **Used for:** step 6, through 1.3's upload route.
- **Web route:** `src/app/api/uploads/presign/route.ts` — **exists** (1.3). `uploads:presign` 30/min,
  sized for "one picker batch is 6 photos; a batch plus two retry rounds is 18". Unchanged.
- **Prod:** on prod.

No new `/api` route in this ticket.

## Web flow design

- **URLs**
  - `/onboarding` — the only new route, in the **`(focus)`** group (full-screen task, no navigation).
    Its first page: `(focus)` has had a layout and an `error.tsx` since 0.7 and no pages.
  - `?step=1…8` mirrors the current step so browser Back and the back-swipe step backwards instead
    of leaving the flow with the answers. It is written with `window.history.pushState`, which Next
    supports for shallow URL changes, and read back through a `popstate` listener, so no step costs
    a server round trip. Nothing but the step number goes in the URL.
  - `?returnTo=<path>` — where to go when it is done, validated by `safeReturnTo`. Nothing else.
  - No `/in-app/` twin and no metadata beyond `noindex`: there is nothing here to share.
  - The page is a server component, which is what lets it read the Apple-name cookie and the session
    before anything renders, and hand the two names to the flow as props (Rule 35). No name ever
    sits in a URL.
- **Entry points on the web:** the two gates (below). No button anywhere opens onboarding.
- **The gate, in two halves**
  1. **Server** — `(main)/layout.tsx`. It already reads the session; when there is one it also reads
     `hasBasicInfo` and, when false, `redirect("/onboarding?returnTo=<this path>")`. A layout is not
     given the pathname, so `src/middleware.ts` adds `x-pathname` to the request headers it already
     rebuilds (it does the same with the CSP today), and the layout reads it with `headers()`.
  2. **Client** — `AccountChecks` (already mounted in the root layout, already reading `meQuery`).
     Its About-you modal becomes
     `router.replace("/onboarding?returnTo=" + encodeURIComponent(pathname + search))`. This is the
     half that catches an in-place sign-in, where no navigation happens and the server gate does not
     run. Its deleted-account sign-out stays as it is.
- **Signed-out path:** `SIGNED_IN_PATHS = ["/onboarding"]` in the middleware (its first entry) →
  `/login?returnTo=/onboarding`.
- **The pending join.** Today a signed-out visitor who presses Join signs in over the event page and
  the join sheet opens by itself, because the pending action sits in React state beside the page and
  `useHasProfile` holds it until the profile exists. A brand-new account now navigates to
  `/onboarding`, and that state does not survive it. **Recommendation: let it go.** `returnTo` brings
  them back to the event page and they press Join once more. Carrying the action across would mean a
  new URL flag such as `/event/123?join=1` that opens a sheet on load — a new, abusable surface for
  the rarest path in the product (a brand-new account that signs up from a Join button). The ROADMAP
  offers both; this is the cheaper half. See § Open questions.
- **Back, reload, share:** Back steps back through the flow and, from step 1, asks to log out.
  A reload starts again at step 1 (Rule 31). There is nothing to share.
- **Mobile vs desktop**
  - the column is `PageContainer width="reading"` (`max-w-2xl`, the reading width for forms);
  - `TopBar` holds the step-back button in `leading` and "Log out" in `actions` — not `close`, which
    would imply the flow can be abandoned;
  - the progress bar sits under the top bar, full width of the column;
  - `Next` is a `size="lg" fullWidth` button pinned to the bottom of the viewport on phones
    (`fixed inset-x-0 bottom-0 md:hidden` with `pb-[max(1rem,env(safe-area-inset-bottom))]`, the
    repo's pattern) and in the column from `md`;
  - step 6's grid is 3 columns at every width (1.3's own); step 7's chips wrap;
  - 44 px targets, `dvh`, safe-area insets.

## Adaptation decisions

| iOS pattern | Web pattern | Why |
|---|---|---|
| 8 pushed `NavigationStack` screens | 1 route, 8 step components, the step in the URL | the steps cannot be deep-linked (step 5 makes no sense without 1–4) but Back must still work; `ui-adaptation.md` sends a non-linkable multi-step flow to one surface with internal steps |
| `RegistrationEmojiProgressBar`: 8 icon discs, a gradient track, per-step accent colours, a glow, spring animations, haptics | 8 small discs on a hairline track, the current one filled `bg-primary`, completed ones `bg-fill-strong`, upcoming ones `border-hairline`; `motion-safe:` transitions; same 8 icons | no shadows and no decorative gradients in this design system; the icons carry the meaning |
| `checkmark.square.fill` / `square` for "visible" | a `Checkbox` primitive | the same control, drawn the web's way. **Not a `Switch`** — see § Reuse |
| `.alert` for Log Out | `ConfirmDialog` | `ui-adaptation.md`; never `window.confirm` |
| six category colours on the interest chips (green, cyan, orange, blue, purple, red) | one chip style: selected `bg-primary text-on-primary`, unselected `bg-fill text-fg-soft` | the design system is monochrome with four semantic tints, and cyan and purple are not among them. The section headings already group them, which is what the colours were doing. |
| the occupation list inside the field's rounded box | a listbox under the field, keyboard-navigable | the same affordance as 1.4's `PlaceSearch`, which sits next to it in the flow |
| `CustomSearchBar` with a Cancel button, and the title hidden while searching | a plain search `Field` with a clear button; the title stays | the title is the page's `h1`; hiding it would leave the page without one |
| photos uploaded when step 6's `Next` is pressed | uploaded as each photo is cropped | 1.3's established pattern, and it is what keeps Rule 29's bug out |
| `LoadingScreenView` over the whole screen while submitting | `Button loading` plus the form disabled | a full-screen cover hides the answers the person may want to check |
| haptics, Tenjin `sign_up` | nothing | no web equivalent |

## Security and abuse review

- **`POST /api/users/me/profile`** (exists): `auth: "user"`, 10/min per person, every field bounded by
  zod and by the spec type. The identity comes from the verified session; there is no `userId` in the
  body to act as. `subToEmail` is read from a server-written httpOnly cookie keyed to the signed-in
  account, never from the body (Rule 30) — a consent record the browser could assert would be worth
  nothing. `forwardMessage: false`. Double submit is stopped by `Button loading`; 409 counts as done.
- **`profilePhotos`**: the browser could put any string in the array, so the schema requires each
  entry to be one of our own bucket URLs (`isPhotoUrl`, 1.3 — host equality, not a prefix test).
  Without that, a profile photo could point anywhere and every viewer's browser would fetch it.
- **`/api/uploads/presign`** (exists, 1.3): JPEG only with the magic bytes checked, 10 MB cap, the
  object key made by the server, the presigned URL never reaching the browser, the bucket checked
  host for host.
- **`/api/places/*`** (exists, 1.4): the Google key is read server-side only; `auth: "none"` with a
  60/min per-IP limit on suggest.
- **The gate**: a server redirect, so a person without basic info never gets a `(main)` page's HTML —
  not merely a hidden UI. `returnTo` is `safeReturnTo`-validated everywhere, so the gate cannot be
  turned into an open redirect. `x-pathname` is a request header the middleware sets; it never
  reaches a response.
- **The answers** live in React state and in no URL, no `localStorage` and no cookie. A birth date
  and a city are personal data; `web-rules.md` § localStorage allows only harmless preferences.
- **The Apple-name cookie** is httpOnly, so no script reads it; it is keyed to a Cognito username and
  only ever applies to the account signed in now (Rule 36), which is what stops a name left behind on
  a shared browser from pre-filling someone else's step 1. Its contents are treated as outside data:
  bounded, filtered to Rule 3's characters, and rendered as text (Rule 37). The route deletes it
  whatever it held (Rule 38) and never takes the submitted name from it (the browser may state a
  name; it may not state consent).
- **Rate limits** already fit: 6 photos plus two retry rounds is 18 of the presign route's 30/min, and
  one submit of the profile route's 10/min.
- **No new third-party origin**, so `src/lib/http/csp.ts` is untouched.
- **Known issues from `web-rules.md` this ticket touches** — it closes the last two open rows:

  | Issue | What 1.5 does |
  |---|---|
  | `!` on outside data in `features/auth/hooks/usePhotoCrop.ts` (fixed in 1.3) | 1.3 deletes the hook; 1.5 deletes `ProfileSetupModal`, its last importer, so the branches can merge |
  | the register screen asks for the browser's position as it opens and sends it to `nominatim.openstreetmap.org` (fixed in 1.4, 1.5) | 1.4 deletes `useCityAutocomplete` and takes nominatim out of the CSP; 1.5 deletes its last importer. Geolocation is then asked for nowhere in this flow at all. |
  | WebP accepted but its magic bytes unchecked | closed by 1.3 (JPEG only) |
  | `register`/`resend`/`verify` answered with Cognito's message text | closed by 1.1 |

  Not touched: the exact coordinates sent for ask-to-join events (3.1), the gallery's focus ring
  (3.1), `getServiceToken`'s `as`.

## Branch merge

This is the ticket that makes 1.1, 1.3 and 1.4 mergeable, so it is worth writing down.

| Branch | What it did here |
|---|---|
| `feature/web-app` | `AuthModal.tsx` holds all six auth screens, including About-you, which uses `useCityAutocomplete` and `usePhotoCrop` |
| `web/1.1-auth-pages` | deleted `AuthModal.tsx`; **forked** its About-you step into `ProfileSetupModal.tsx`, which still imports both hooks |
| `web/1.3-media` | kept `AuthModal.tsx` and rewired its photo step to `PhotoPicker` + `useUpload`; **deleted `usePhotoCrop.ts`** |
| `web/1.4-places` | kept `AuthModal.tsx` and rewired its city field to `PlaceSearch`; **deleted `useCityAutocomplete.ts`** |

So merging 1.1 with either of the others gives a modify/delete conflict on `AuthModal.tsx` and a
build that cannot resolve `ProfileSetupModal`'s imports. The resolution, all of it inside this
ticket: take 1.1's deletion of `AuthModal.tsx` (1.3's and 1.4's edits to it are to a file that no
longer exists), take 1.3's and 1.4's deletions of the two hooks, and delete `ProfileSetupModal.tsx`.
Nothing else on those branches imports any of the three.

## Apple's name — the contract with ticket 1.2

Apple returns a person's name **only on their very first sign-in**, and never again. iOS puts it in
app-wide state (`ContentViewModel.appleSignInInfo`) and step 1 reads it from there
(`RegistrationFullNameView.swift:121-127`). The web has nowhere equivalent: 1.1's auth provider is
unmounted by `finish()`, and `CLAUDE.md` forbids personal data in `localStorage`. So the name travels
in an httpOnly cookie, the same mechanism 1.1 chose for the email-updates choice — and if onboarding
does not consume it, an Apple user's name is lost for good.

**Who owns which half.** Ticket 1.2 writes the cookie in `/api/auth/apple`. This ticket reads it,
pre-fills with it, and deletes it. 1.2 is spec-only and blocked on B1, so **the cookie will not exist
when 1.5 is built** — design for it, do not depend on it, and guard for its absence, which is the
case for every non-Apple registration, i.e. nearly all of them. Whichever ships second must find the
other half already matching this contract:

Read from 1.2's own spec (`ios-port/apple-sign-in/SPEC.md` in its worktree, Rules 7–8 and phase 2),
so the two halves match:

| | |
|---|---|
| **Name** | **`togeda_apple_name`**, `__Host-` prefixed in production. 1.2's spec says "mirror `email-choice.ts` exactly" but never names the cookie; this pins it, since both halves must spell it the same. |
| **Attributes** | `httpOnly`, `secure` in production, `sameSite=lax`, `path=/`, **24 hours** — 1.2 Rule 7, which is 1.1's `attributes()` helper unchanged |
| **Value** | JSON: the account's Cognito username, the first name, the last name |
| **Written by** | **1.2**, in `/api/auth/apple`, once the sign-in succeeds and only when Apple actually sent a name (it does so on the first sign-in only) |
| **Read by** | **1.5**, in `/onboarding/page.tsx`, server-side, matched against the session's user id |
| **Deleted by** | **1.5**, in `POST /api/users/me/profile`, beside the email-updates cookie |
| **Never** | read from the browser, sent in a URL, or trusted as the submitted name (1.2 Rule 8: "the name is a prefill, nothing more") |

**Where the code lives — and who writes it.** `features/auth/logic/apple-name.ts` (pure: parse,
serialize, and "does it apply to this account?") plus `features/auth/server/apple-name.ts` (the
cookie), the same two-file shape as `email-subscription.ts` + `email-choice.ts`. **Both files are
listed in 1.2's phase 2, so they are 1.2's**, and 1.5 only imports them — there must not be a second
copy. But 1.2 is blocked on B1 and 1.5 is not, so in practice 1.5 lands first and creates them to
1.2's acceptance criteria (round-trip; nothing for a different account id, an absent, empty,
malformed or non-JSON value; trimmed; names over 100 characters dropped). Whichever ticket gets
there first writes them; the other finds them in place and changes nothing. Until 1.2 ships, the
reader always answers "no name" — which is also what every non-Apple registration does.

The one rule 1.5 adds on its own side is Rule 37's three-character floor: 1.2 bounds the name from
above, onboarding is where a name too short to pass step 1 must not be pre-filled at all.

**Not cleared on sign-out**, as 1.1's cookie is not: it is keyed to an account, so it cannot leak into
another one, and it expires on its own.

## B4 — the device type

`UserDto.deviceType` is `enum [IOS, ANDROID]` (`openapi/openapi.yaml`, confirmed against prod by
api-map.md). There is no `WEB`, which is backend ticket B4, and B4 is **not done**.

- **What iOS sends:** `deviceType: .IOS` (`RegistrationViewModel.swift:44`).
- **What the web will send until B4 lands: nothing.** The field is optional in the spec, the web's
  profile schema does not include it today, and the alternative — sending `IOS` — would be a lie
  stored on the account.
- **Consequence a person would notice: none.** `deviceType` appears in the spec in exactly two
  places: this request body, and the `addDeviceTokenForUser` query parameter (push, backend ticket
  B3, not on the web). **No response DTO carries it**, so nothing the web or the app shows reads it
  back. The field matters for push routing and for Togeda's own analytics, neither of which the web
  has yet. Web accounts will simply have no device type recorded until B4; when it lands, this is a
  one-line change in `profileSchema`.
- `src/lib/config/README.md:11` notes the other half of B4 — `/app/config?platform=IOS` — which this
  ticket leaves exactly as it is.

## Reuse and new code

**Reused as it is**
- `POST /api/users/me/profile` and `/api/uploads/presign` — both exist, no new route in this ticket.
- `features/media`: `PhotoPicker` (default 6 slots), `useUpload(PHOTO_BUCKETS.profile)`,
  `uploadedUrls`, and the wiring pattern 1.3 wrote for the one-slot profile photo.
- `features/places`: `PlaceSearch mode="cities"`, `ResolvedPlace`. **This is that mode's first
  screen** — 1.4 built it for this ticket and nothing has used it yet.
- `components/ui`: `Field`, `Button` (`softDisabled`, `loading`), `ConfirmDialog`, `Banner`,
  `Spinner`, `Icon`, `Tag`.
- `components/layout`: `TopBar`, `PageContainer`, `ICON_BUTTON`.
- `lib`: `safeReturnTo`, `loginPath`, `isPhotoUrl`, `PHOTO_BUCKETS`, `useSession`, `meQuery`,
  `userKeys`, `defineRoute`.
- `features/auth`: `AccountChecks` (rewired), `useHasProfile`, `redirectIfSignedIn`.

**Do the two dependencies need a prop they do not have?**
- **`PhotoPicker`: no.** `slots` defaults to 6, `onChange` reports `{ slots, changed }` with a stable
  `PickedPhoto.id` per pick, `disabled` covers the saving state, and `coverSuggestion` is simply not
  passed. Step 6 is `<PhotoPicker onChange={…} disabled={uploading} />`.
- **`PlaceSearch`: one, `initialQuery`.** It holds its field text inside `usePlaceSearch`
  (`useState("")`) with no way to seed it, so leaving step 4 and coming back would show an empty
  field while the flow still holds the picked city — the person would think they had lost it. The fix
  is one optional prop threaded into that `useState`. `onClear` already exists for the other half
  (typing over a pick drops it). No `bias` is passed: onboarding has no location yet, and
  `web-rules.md` allows geolocation only after a user action.

1.2 needs no shared primitive of its own (`BrandIcon` already carries the Apple logo), so nothing
here is built for its sake except the cookie reader § Apple's name describes.

**New primitive in `src/components/ui/`**
- `Checkbox.tsx` — a drawn box with a real `<input type="checkbox">` behind it, a label, an optional
  description, and `peer-focus-visible` ring handling. 1.1 hand-rolled exactly this markup inline in
  `RegisterForm` for the email-updates box; step 3 is its second caller, which is the moment
  `CLAUDE.md` says to make it shared. Props: `checked`, `onChange`, `label`, `children`, `disabled`.
  Moving `RegisterForm` onto it is listed as a follow-up, not done here (`ui-adaptation.md`: don't
  move existing call sites unasked).
- `Tag` gains a selectable form: `selected` and `onToggle` make it a `<button aria-pressed>`; without
  them it stays the `<span>` the event and club pages render. Extended, not forked.
- `Icon` gains `pencil`, `cake`, `user` and `briefcase` (Heroicons v2 outline). `map-pin`, `camera`,
  `sparkles`, `ticket`, `check` and `magnifying-glass` are already there.

**New files**
```
src/app/(focus)/onboarding/page.tsx          the route: noindex, the already-done redirect, renders the flow
src/features/onboarding/README.md
src/features/onboarding/components/OnboardingFlow.tsx   client: the step switch, the URL sync, submit
src/features/onboarding/components/StepProgress.tsx     the 8-step bar
src/features/onboarding/components/StepLayout.tsx       title, body, hint, warning, Next
src/features/onboarding/components/steps/{Name,BirthDate,Gender,City,Occupation,Photos,Interests,Referral}Step.tsx
src/features/onboarding/components/LogOutEscape.tsx     the ConfirmDialog
src/features/onboarding/hooks/useOnboarding.ts          the answers, the step, the submit
src/features/onboarding/logic/answers.ts (+ .test.ts)   per-step validity, the body builder
src/features/onboarding/logic/steps.ts (+ .test.ts)     the eight steps, their icons and order
src/features/onboarding/logic/interest-sections.ts (+ .test.ts)  the six sections and the search filter
src/features/onboarding/logic/occupation-filter.ts (+ .test.ts)
src/features/onboarding/server/basic-info.ts            server-only: hasBasicInfo, cache()'d
src/features/auth/logic/apple-name.ts (+ .test.ts)      1.2's file by rights; 1.5 writes it only because 1.5 lands first (§ Apple's name)
src/features/auth/server/apple-name.ts                  the same: the cookie 1.2 writes and 1.5 reads and clears
src/lib/validation/profile.ts (+ .test.ts)              names, dates, noon UTC, the bounds — shared by the forms and the route schema
src/lib/catalog/interests.ts                            the 129 bundled interests, 9 lists
src/lib/catalog/occupations.ts                          the 152 bundled occupations
src/lib/catalog/README.md
src/components/ui/Checkbox.tsx
```

`src/lib/catalog/` is a new `lib` folder for the two bundled iOS lists, on 0.9's precedent
(`src/lib/config/off-platform-links.ts` keeps iOS's bundled link list). 1.8 (edit profile) and
Stage 3's create-event both need the interests, so putting a 129-entry catalogue inside the
onboarding feature and moving it later is churn. The alternative — `features/onboarding/logic/` —
is allowed by the import rules and is one line to change if you prefer it.

**Changed files**
```
src/app/(main)/layout.tsx                    the gate
src/app/api/users/me/profile/route.ts        the widened schema; clears the Apple-name cookie too
src/middleware.ts                            SIGNED_IN_PATHS = ["/onboarding"]; x-pathname on the request
src/features/auth/components/AccountChecks.tsx   the modal becomes a redirect
src/features/auth/logic/validation.ts        the four profile checks move to lib/validation/profile.ts
src/features/auth/logic/validation.test.ts   follows them
src/lib/api/services/users.ts                + hasBasicInfo
src/lib/app-api/schemas/auth.ts              profileSchema: the real bounds, phoneNumber gone
src/components/ui/Tag.tsx                    + selected / onToggle
src/components/ui/Icon.tsx                   + 4 icons
src/app/(auth)/layout.tsx                    its comment says onboarding joins this group; it joins (focus)
docs/web-app/ROADMAP.md, CLAUDE.md           tick 1.5, record what it left
```

**Deleted**
```
src/features/auth/components/ProfileSetupModal.tsx   the last of AuthModal
src/features/auth/hooks/usePhotoCrop.ts              orphaned by it (already deleted on 1.3)
src/features/auth/hooks/useCityAutocomplete.ts       orphaned by it (already deleted on 1.4)
```

## Phases

Each phase leaves `npm run check` green.

| # | Goal | Files | Done when |
|---|---|---|---|
| 0 | the base: merge 1.1, 1.3 and 1.4 onto this branch, resolving § Branch merge | — | `npm run check` and `npm run build` pass with all three in |
| 1 | the service, the schema, the catalogue, the shared validation, the Apple-name cookie | `services/users.ts`, `schemas/auth.ts`, `lib/validation/profile.ts`, `lib/catalog/*`, `auth/logic/apple-name.ts`, `auth/server/apple-name.ts` | the schema still satisfies `UserDto`; `profile.test.ts` covers Rules 1–9, 15, 19, 22, 28; `apple-name.test.ts` covers Rules 36–37 |
| 2 | the pure logic | `features/onboarding/logic/*` | `answers.test.ts`, `steps.test.ts`, `interest-sections.test.ts`, `occupation-filter.test.ts` cover Rules 10–27, 31 |
| 3 | the primitives | `ui/Checkbox.tsx`, `ui/Tag.tsx`, `ui/Icon.tsx`, `PlaceSearch`'s `initialQuery` | `design-system.test.ts` green; the eight icons exist |
| 4 | the flow and its eight steps | `(focus)/onboarding/page.tsx`, `features/onboarding/components/*`, `hooks/useOnboarding.ts` | every step reachable, the warnings right, Submit builds the exact body |
| 5 | the gate, and the end of `ProfileSetupModal` | `(main)/layout.tsx`, `middleware.ts`, `AccountChecks.tsx`, the three deletions | no account without basic info can see a `(main)` page; nothing imports the deleted files |

## Acceptance criteria

- [ ] A new account signing up with email lands on `/onboarding` and cannot leave it except by
      finishing or logging out.
- [ ] Each step's `Next` is soft-disabled until its answer is valid, and pressing it shows the
      warning (iOS's order, Rule 10).
- [ ] "Anne Marie" is accepted, "Anne-Marie", "O'Brien", "Le" and "Lee2" are rejected (Rules 1, 3).
- [ ] With an Apple-name cookie for **this** account, step 1 opens with both fields filled in and
      editable; with one for another account, a malformed one, or none, both are empty (Rules 35, 36).
- [ ] A cookie holding `"Jo"`, 200 characters, or `"J0"` leaves that field empty rather than
      pre-filling something step 1 would reject (Rule 37).
- [ ] After a successful submit the Apple-name cookie is gone from the browser, whether the
      pre-filled name was kept or replaced (Rule 38).
- [ ] "1/1/2000" is rejected and "01/01/2000" accepted; 17 years and a day old is rejected; 121 years
      old is rejected (Rules 6–8).
- [ ] The submitted `birthDate` is `YYYY-MM-DDT12:00:00Z` for the typed day, in every browser time
      zone, checked with the time zone set to UTC−11 and UTC+13 (Rule 9).
- [ ] "visible" is ticked when step 3 opens (Rule 12).
- [ ] Typing a city without picking one keeps `Next` soft-disabled and shows the warning (Rule 13).
- [ ] Leaving step 4 and returning shows the picked city still in the field (`initialQuery`).
- [ ] An occupation outside the list is accepted; 51 characters is not (Rules 15, 17).
- [ ] 6 photos upload once each; going back to step 6 and forward again uploads nothing and sends 6
      URLs, not 12 (Rule 29).
- [ ] A failed photo shows "Try again" and only it is re-sent (Rule 21, 1.3's Rule 31).
- [ ] The 21st interest tap does nothing and the button reads "Next (20/20)" (Rule 23).
- [ ] The six sections hold the nine lists in the paired order, and search hides empty sections
      (Rules 26, 27).
- [ ] An empty referral code is left out of the body; a lowercase one is sent uppercased (Rule 28).
- [ ] The body carries no `subToEmail` and no `phoneNumber`, and `subToEmail` arrives at the backend
      from the cookie (Rule 30 — 1.1's `email-subscription.test.ts` still passes).
- [ ] A reload mid-flow starts again at step 1; `/onboarding?step=6` opened cold does the same
      (Rule 31).
- [ ] `hasBasicInfo` failing leaves every `(main)` page exactly as it is (Rule 32).
- [ ] A signed-out visit to `/onboarding` goes to `/login?returnTo=/onboarding` (Rule 33).
- [ ] A person who already has a profile opening `/onboarding` is sent away (Rule 34).
- [ ] Nothing in the repo imports `ProfileSetupModal`, `usePhotoCrop` or `useCityAutocomplete`, and
      no code asks for geolocation in this flow.

Vitest files: `src/lib/validation/profile.test.ts`,
`src/features/onboarding/logic/{answers,steps,interest-sections,occupation-filter}.test.ts`,
`src/features/auth/logic/apple-name.test.ts`.
No iOS test file maps onto them (there are none); every case comes from the rules above.

## QA script (Chrome, run automatically)

- **Data needed:** a throwaway email the owner names, on the **test** backend
  (`BACKEND_URL=<test> npm run dev`), plus `GOOGLE_MAPS_SERVER_KEY` — **without the key, step 4
  cannot be passed and no run can reach Submit.** Two or three local images, one over 10 MB.
- **Widths:** 390 × 844, 768 × 1024, 1280 × 800.
1. Register → verify → land on `/onboarding` at step 1 with the progress bar on step 1 and "Log out"
   in the top bar.
2. Press `Next` empty → the 3-character warning. Type "Le" → same. "Lee2" → the letters warning.
   "Lee" / "Marsh" → `Next` works.
3. Back on step 1 → the Log Out dialog; "No" returns, Escape returns, focus comes back to the
   button; "Yes" signs out and goes to `/`.
4. Step 2: type `0`, `1` → focus jumps after the second digit; "31/02/2000" → "Please write a valid
   date."; a 17-year-old date → the 18 warning; "01/01/1800" → "You can't be that old…".
5. Step 3: `Next` before choosing → "Please select your gender."; the checkbox starts ticked; untick
   and re-tick with the keyboard.
6. Step 4: type "Sofi" → suggestions; pick → the field reads "Sofia, Bulgaria"; `Next`. Go back →
   the city is still in the field. Type over it → the pick is dropped and `Next` soft-disables.
7. Step 5: type "soft" → the list filters; pick "Software Engineer" → the list closes; paste 60
   characters → the limit warning.
8. Step 6: pick 3 photos at once → the batch review → crop → three slots filled, each uploading then
   done. Drag to reorder with the mouse, then with the row menu's Move left/right. Delete one. Pick
   the >10 MB file → "That photo is over 10 MB…". `Next` with every slot empty → the warning.
9. Step 7: select 4 → the button reads "Select at least (4/5)"; a fifth → "Next (5/20)"; select 20
   → the 21st does nothing; search "foot" → only matching sections remain.
10. Step 8: leave the code empty → Submit → land on `/` (or the event page when `returnTo` is set)
    with the tab bar present. Reading `/api/users/me` shows the real name, city, occupation, 3 photos
    and 5+ interests — no invented phone number, no stock photo.
11. Reload at step 5 → back to step 1, empty. Browser Back from step 5 → step 4 with the answers
    intact. Browser Forward → step 5.
12. The gate: with the new account's profile in place, open `/onboarding` → sent away. Sign out and
    open it → `/login?returnTo=/onboarding`.
13. Network: on step 6 go offline and pick a photo → "Couldn't upload your photos." + "Try again";
    back online → Try again succeeds. On step 8 go offline → "Network error. Please try again." and
    Submit still pressable.
14. The Apple pre-fill, **without Apple**. Apple refuses `localhost` and 1.2 does not exist yet, so
    this is tested by writing the cookie by hand: in dev the name has no `__Host-` prefix and Secure
    is off, and `httpOnly` only stops a script *reading* a cookie, so one set from the console is
    still sent and parsed exactly like 1.2's. In the console,
    `document.cookie = 'togeda_apple_name={"userId":"<this account>","firstName":"Jane","lastName":"Appleseed"}; path=/'`,
    then open `/onboarding` → step 1 pre-filled and editable. Repeat with another account's
    `userId`, with `"Jo"`, and with `"J0"` → the fields stay empty in each case. Finish the flow →
    the cookie is gone. **No step of this flow needs a real Apple sign-in.**
- **Keyboard-only pass:** the whole flow with Tab, Shift-Tab, Enter, Space and Escape — including the
  city combobox (arrows, Enter, Escape), the occupation list, the photo slot menus, the interest
  chips (Space toggles) and the Log Out dialog (focus trapped, returned on close). Visible focus
  everywhere.
- **Console and network after each step:** no CSP violation, no 4xx or 5xx that is not intended, and
  no request carrying a token, a password or a precise location.
- **Prod check:** nothing here is dev-only, so there is nothing to keep dormant. Still run step 1
  through the gate against `BACKEND_URL=https://api.togeda.net` with an existing account to confirm
  `hasBasicInfo` answers true and no page changes. **Stop before submitting a profile on prod.**

## Open questions

1. **The pending join. Settled by the owner on 8 December 2026: re-open the sheet.** A brand-new
   account that pressed Join, signed in over the page and finished all eight steps lands back on
   that event with the join sheet open. The marker is one search parameter, `?join=1`, written by
   `src/hooks/usePendingJoin.ts` when the auth dialog opens for an action that only *opens* a sheet,
   and stripped the moment the sheet is answered or abandoned. It carries nothing but "open the
   sheet": the person still confirms, and no code path on that route completes a join by itself.
   The club's one-tap free join is deliberately **not** remembered, because re-opening it would be
   joining.
2. **Three copy fixes.** "Plese enter a location…" → "Please…", "Occupation name…" gains a full stop
   that iOS lacks on "Please fill in the field", and the Log Out dialog's "want logout" → "want to
   log out?". One unreachable, misspelled string ("Pleas select no more than 20 interests.") is
   dropped rather than ported. All four are in § Exact copy; say the word and they ship as iOS has
   them.
3. **`forwardMessage` on submit.** Settled in build phase 1 by submitting a nonsense referral code
   against the test backend (§ API). Recorded so it is not skipped; no decision needed now.
4. **The Apple pre-fill** is settled, not open: § Apple's name holds the contract, read off 1.2's own
   spec, and Rules 35–38 the behaviour. Nothing here needs a decision from you. Two notes for
   whoever builds 1.2, both recorded in the shared notes: 1.2's spec never names the cookie, so this
   spec pins it as `togeda_apple_name`; and `apple-name.ts` is 1.2's file by rights but 1.5 will
   write it first, because 1.2 is blocked on B1. The pre-fill is QA'd by writing the cookie by hand
   (QA step 14) — no real Apple sign-in anywhere in this ticket, which is just as well, since Apple
   refuses `localhost`.


## What changed while building (8 December 2026)

The spec is otherwise as approved. These are the places the built flow differs from the text above,
each decided at the keyboard and each visible in QA:

1. **The frame is a header plus one sticky bar, not `TopBar` plus a phone-only fixed footer.**
   `TopBar` belongs to the `(main)` shell and carries navigation this route must not offer, so the
   flow draws its own 12 rem-high header (Back, "Log out"). The button is a sticky bar at every
   width rather than `fixed … md:hidden`: QA at 390 px showed the long interests list reading
   straight through the half-transparent `softDisabled` button, so the bar is opaque `bg-canvas` and
   the step's warning now sits inside it, next to the button that reveals it.
2. **Each step opens on its own first control.** Swapping the step otherwise dropped keyboard focus
   on the document, so `Tab` restarted at the header on every step. One effect in `OnboardingFlow`
   focuses the step's first control, which replaced the three per-step `autoFocus` props.
3. **Step 3 uses native radio inputs** behind the drawn buttons, instead of `role="radio"` buttons.
   The browser then groups them, moves between them on the arrow keys and announces "1 of 2"
   without any of that being written here.
4. **Step 6 keeps its photos when you go back.** The picker is rebuilt on every step change and owns
   its slots, so the uploaded URLs are handed back to it as `existingUrls` — the same prop an edit
   screen uses.
5. **Open question 3 (`forwardMessage` on submit) is still open.** Settling it needs a real
   `addBasicInfo` against a backend, and this ticket was built without ever registering an account.
   The route keeps `forwardMessage: false`, which is the safe setting; an unknown referral code
   therefore reads as "Failed to create profile" rather than whatever the backend says.

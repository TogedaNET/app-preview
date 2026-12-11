# The Togeda web app: the whole picture

Written 2026-12-09, for the project owner.

The other docs in this folder are written for a **developer joining the project**.
This one is written for **you** — what the thing is, what all the stages do, where you
are, and how to drive the work. Nothing here replaces those docs; it's the map that
sits above them.

| If you want | Read |
|---|---|
| The map (this page) | `OWNERS-GUIDE.md` |
| Onboarding a new developer | `START-HERE.md` |
| Why the code is shaped as it is | `ARCHITECTURE.md` |
| Every ticket in detail | `ROADMAP.md` |
| The rules the code must follow | `CLAUDE.md` (repo root) |
| What's broken or risky right now | `QA-FINDINGS.md` |
| What the backend team must change | `BACKEND-ASKS.md` |
| What was done in Stage 1 | `STAGE-1-REPORT.md` |

---

## 1. What this project actually is

Togeda is an iOS app — events, clubs, tickets, chat. **This project rebuilds the entire
iOS app as a website**, so people can use Togeda in a browser on a phone or a desktop
without installing anything.

It is not a marketing site and not a cut-down companion. The goal is **full parity**:
everything the app does, the website does.

### What already existed before this work

The repo wasn't empty. It was a small public site that could already do:

- public event and club pages
- an email and Google sign-in modal
- the event join sheet, with tickets, promo codes and holds
- club join and the Stripe tier manager

That code is the starting point, not a throwaway. Tickets marked ***delta*** in the
roadmap mean "this already half-exists — change only what iOS does differently."

### The two guiding rules

Everything else follows from these:

1. **Behaviour is iOS's. Look and flow are the web's.**
   Every rule, limit, state, piece of copy and edge case is copied from the Swift source
   exactly — not from memory, not reinvented. But the *layout* is designed for the web.
   A SwiftUI screen is never copied literally.

2. **Launch happens once, at the very end.**
   Nothing ships to real users until the website matches the app completely. There's no
   partial release.

### Where everything lives

| What | Where |
|---|---|
| The website's code | `TogedaNET/app-preview`, branch `feature/web-app` |
| The iOS app (read-only reference) | `TogedaNET/TogedaTest3` |
| Your local copy | `~/Documents/app-preview` |
| Your local iOS copy | `~/Documents/TogedaTest3` |
| Branches that stay untouched until launch | `develop`, `master` |

`feature/web-app` is the trunk for this whole effort. Each ticket gets its own branch off
it, and merges back when it's done.

---

## 2. The nine stages, in plain language

61 tickets, grouped into 9 stages. **Stages run in order** — each one needs the one before
it. Sizes: **S** = one screen or rule set · **M** = a few screens · **L** = a flow across
several screens.

### Stage 0 · Foundation — ✅ done, merged 2026-12-04

**Changed nothing a user can see.** It rebuilt the plumbing so every later ticket is
quick and safe instead of slow and risky. Nine tickets:

| | What it did |
|---|---|
| 0.1 | Reorganised the code into tidy folders, and split up some 700–1,500-line monster files |
| 0.2 | Moved the login session into secure cookies the browser's JavaScript can't read |
| 0.3 | Made every server endpoint go through one gate that checks login and rate limits |
| 0.4 | Added the security headers that stop other sites injecting code into ours |
| 0.5 | Added the data-caching layer, so screens don't re-fetch what they already have |
| 0.6 | Defined the colour and component system, so everything looks consistent |
| 0.7 | Built the app shell: the phone tab bar, the desktop sidebar, the page frames |
| 0.8 | Set up proper URLs (`/event/123`), old-link redirects, and link previews |
| 0.9 | Loads settings from the backend instead of hard-coding them |

**Why it mattered:** without 0.2 and 0.3, every single later ticket would have had to
reinvent login and security, and would have got it slightly wrong each time.

### Stage 1 · Accounts and profiles — in progress, this is where you are

Everything to do with *being a person* on Togeda: signing up, your photos, your profile,
your settings. 10 tickets. Detail in section 3 below.

### Stage 2 · Discovery — next

How people **find** things. The feed of events and clubs, filters and sorting, the city
picker for when location is off, search, sharing links, reporting, and the map with
clustered pins. 7 tickets, two of them large.

### Stage 3 · Events

The full signed-in event experience. The event page at parity, the join flow checked
against the current app, participants and join requests and waitlists, host tools,
moderation (remove and ban), and post-event reviews. 6 tickets.

### Stage 4 · Clubs

The same for clubs: the club page, members and admins and tiers, the membership flow,
and a club's event list. 4 tickets. Smaller than Stage 3 because it reuses most of it.

### Stage 5 · Create and edit

Where people **make** things, and the biggest stage. Stripe Connect onboarding so hosts
can take money, a map venue picker, a description editor, create-event, ticket types and
promo codes, create-club with its tier editor, the edit screens, and drafts. 9 tickets, three of them large.

### Stage 6 · Friends and notifications

Friend lists, requests, accepting and removing; the notification list with an unread
badge. 2 tickets. Notifications are polled here and become live in Stage 7.

### Stage 7 · Chat

Real-time messaging — the most technically demanding stage. A live websocket connection,
the inbox, the chat room with replies and likes and edits and unsending, images, pinned
messages, polls, sharing events into chats, and group chats. 8 tickets.

### Stage 8 · Launch readiness

The last mile. Browser push notifications, error monitoring, a shared rate-limit store if
there's more than one server, an automated smoke-test suite, an accessibility and
performance pass over every page, and then the launch itself — merge to `develop` and
`master`, verify every redirect, and watch. 6 tickets.

### What is deliberately never built

Worth knowing so you don't wonder where it went:

- **Staff admin tools** — app only, your decision on 2026-12-03. Appeals, Blocked From
  App, the admin email composer, trending weight, free boost, roles. The web hides every
  one.
- **Native-only features**, each with a substitute or nothing: calendar integration
  becomes a Google Calendar link plus an `.ics` file; `maps://` becomes a Google Maps
  link; Instagram Stories sharing, haptics, the Lottie splash, attribution tracking and
  the app-icon badge get nothing.
- **Code that's already dead in iOS** — phone verification, Memories, the old chat views,
  the legacy permissions onboarding, and others. Never ported.
- **Registration questions and Badges 2.0** — planned on iOS but not shipped. They wait
  until iOS ships them.

---

## 3. Where you are right now

**Stage 1, with 9 of 10 tickets built.** Seven of them are merged together on a local integration
branch; 1.8 is committed on its own branch, and 1.9 is built on top of it and not yet committed.
Only 1.2 is outstanding, and it is blocked on things only you and the backend team can provide.

| Ticket | What it is | State |
|---|---|---|
| 1.1 `auth-pages` | Login, register, verify, forgot password, Google | ✅ built |
| 1.2 `apple-sign-in` | Sign in with Apple | ⛔ **blocked** — needs an Apple Services ID (yours) and backend B1 |
| 1.3 `media` | Photo picker, cropper, re-encode, upload, viewer | ✅ built |
| 1.4 `places` | City search, reverse geocode, Maps loader | ✅ built, but ⚠️ place lookups are off locally — missing `GOOGLE_MAPS_SERVER_KEY` |
| 1.5 `onboarding` | Profile completion steps | ✅ built |
| 1.6 `account-block` | Blocked cover, case status, appeal | ✅ built |
| 1.7 `my-profile` | The Profile tab | ✅ built and merged, ⚠️ signed-in QA never run |
| 1.8 `edit-profile` | Edit profile, birthday once, socials | ✅ built and committed, ⚠️ signed-in QA never run |
| 1.9 `user-profile` | `/user/[id]`, friendship actions, privacy | ✅ built, reviewed, ⚠️ signed-in QA never run |
| 1.10 `settings` | Settings, password, privacy, delete account | ✅ built |

**Nothing is on GitHub.** Every branch is local only, by your decision, so nothing
can disturb anyone else's work. Work moves to your home PC by flash drive — see
`SETUP-AT-HOME.md` in `~/Documents/togeda-transfer-2026-12-09/`.

### The backend is pointed at the test environment (10 December)

`BACKEND_URL` in `.env` now points at `test-env-11.eba-mjv4k9hc.eu-central-1.elasticbeanstalk.com`
instead of `api.togeda.net`. The production line is still in the file, commented out directly
below it, so switching back is one line.

**Why:** QA needs two accounts with photos, an event and a club. On production those are real —
other people would see them in their feed. On the test backend nothing reaches a real user.

**What this does and does not change:**

- Passwords never went to `BACKEND_URL` and still don't: sign-in talks straight to Cognito over
  HTTPS. `BACKEND_URL` is only the data API.
- The user pool is the same either way, so the same account signs in to both. But the test backend
  has **its own database**, so an account has no profile there and goes through onboarding again.
  That is the mechanism that keeps the content separate.
- The test environment serves **plain HTTP only**, so API traffic carries an access token
  unencrypted. Acceptable for a throwaway test account; do not sign in as your real account.
- All 60 endpoints this app calls exist on it — checked against its live spec, not assumed.

**Before anything production-facing, switch it back.** The checked-in API spec is production's
(CLAUDE.md rule 5), and the test backend can be ahead of it, so something could pass here that
would fail on production.

### What has to happen next, in order

1. **Two test accounts, from you.** Call them A and B. B should have photos, at least one event,
   at least one club, an Instagram handle, and a privacy setting you can switch on and off. This is
   the only thing standing between Stage 1 and done.
2. **One signed-in pass over 1.7, 1.8 and 1.9.** Everything behind the sign-in page is unseen. The
   logic is tested and the routes and redirects are checked, but nobody has used the screens.
   Ticket 1.9's review found a crash on the most ordinary path through the feature — clicking
   "View All" on somebody's profile — sitting behind a thousand passing tests and a clean build.
   It is fixed; the point is that only a person clicking finds that kind of thing.
3. **Then merge Stage 1 together**, once, and delete the ticket branches.
4. **1.2 whenever its two blockers clear** — an Apple Services ID from you, and backend ask B1.

Stage 2 can start before any of that; its own blockers are a server Maps key and nothing else.

### The one measured surprise

The existing docs say that when you merge 1.8, 1.9 and 1.10 together you should
*"expect conflicts only in the docs."*

**That turned out to be wrong, and it's worth knowing before you plan.** A real trial
merge on 2026-12-09 found conflicts in **12 files** across four merges:

```text
+ 1.5 onboarding      CLEAN
+ 1.6 account-block    2 files
+ 1.7 my-profile       5 files
+ 1.10 settings       11 files
```

Most are harmless bookkeeping — `CLAUDE.md` collides every time because each ticket
appends a status line.

Measured in detail on 2026-12-10, the rest are smaller than they first looked. **Every
conflicting change is an addition — nothing was deleted or rewritten on either side**, so
almost all of them resolve by keeping both sides:

| File | What's really going on |
|---|---|
| `src/lib/app-api/users.ts` | **The one to be careful with.** 1.7 and 1.10 each add methods to the same exported `usersApi` object. Both sets must survive. |
| `src/lib/api/services/users.ts` | Same shape: +30 lines from 1.7, +20 from 1.10, no deletions |
| `src/lib/app-api/schemas/users.ts` | Symbol sets are completely disjoint — trivial |
| `src/lib/app-api/types/users.ts` | Pure additions both sides — trivial |
| `src/lib/http/defineRoute.ts` | **1.6 and 1.10**, not 1.7. Small: +12/−5 and +10/−2 |

Two corrections to what was first reported here: `defineRoute.ts` is touched by **1.6 and
1.10** (1.7 never touches it), and a dropped method would **not** slip through silently —
TypeScript fails on the call site. So the realistic cost is 20–40 minutes, not an hour.

This matters because **1.8 and 1.9 are both profile tickets** and will touch that same
area. Building them first means untangling it later with more code piled on; untangling
first means doing it once. Roughly an hour of work either way, but cheaper first.

Also useful: **it's 4 merges, not 7.** `claude/1-5-onboarding-97ec95` already contains
1.1, 1.3 and 1.4 outright, so merging it brings those along.

---

## 4. How to work with me

### The ticket loop

Every ticket goes the same way. **Six steps, and you control step 3.**

```text
1. BRANCH      a fresh branch off feature/web-app
                 (or off the ticket it builds on, if that isn't merged)

2. SPEC        I read the iOS source and write a spec
                 -> I STOP here and show you open questions

3. YOUR GO     you read it, answer the questions, say "go"
                 <- nothing is built before this

4. BUILD       I build it, port the iOS unit tests, run the checks,
               and QA it in a browser at phone, tablet and desktop sizes

5. PR          a pull request into feature/web-app

6. DOCS        tick the ticket off, record what it left behind
```

### The one rule that matters most

> **Questions are not a go.**

If you ask me *"could we do X?"* or *"what would it take to…"*, I answer. I don't start
building. Building needs you to actually say go.

This is deliberate, and it's in `CLAUDE.md` as a project rule. It means you can think out
loud without accidentally launching three hours of work.

### What I'll always stop and ask about

- **A new third-party library.** Approved so far: TanStack Query, Google Maps with
  marker clustering, and the chat websocket client. Anything else needs your OK.
- **A product decision** where the iOS behaviour doesn't translate, or where two readings
  are both defensible.
- **Pushing to GitHub**, committing, or anything else that leaves this machine.
- **Anything that changes real data** — joining, paying, leaving, deleting.

### What I'll do without asking

- Read anything, search anything, run the tests and the build.
- Investigate a question you've asked, including trial merges in a throwaway copy.
- Write and update documentation like this page.

### How to ask well

Short and plain works best. You don't need to name files or write a spec.

| Instead of | Just say |
|---|---|
| "Can you run /port-from-ios edit-profile on a branch off 1.7" | "Start 1.8" |
| "What's the state of the stage" | "Where are we" |
| "Rebuild the bundle and the docs archive" | "Update the folder" |
| "Is anything blocked on me" | "What do you need from me" |

If you want to know the cost before committing, ask *"how long is 1.8?"* — that's a
question, so it gets an answer, not a build.

### A thing worth knowing about long sessions

A conversation has a memory limit. When we hit it, the earlier part gets summarised and
detail is lost. If something matters long-term, it belongs in a file like this one, not
only in chat. That's why the reports exist.

---

## 5. What only you can do

Nobody else can unblock these, and several things are waiting on them.

| # | What | Blocks |
|---|---|---|
| 1 | **`GOOGLE_MAPS_SERVER_KEY`** — in Google Cloud project `1058454532713`, enable Places API (New), create a key with Application restrictions = **None** (the browser key can't be used server-side), and cap its daily quota | 1.4 place lookups, 2.7 map, 5.2 venue picker |
| 2 | **Two test accounts** on the test backend, plus a public event and club with 3+ photos | all signed-in QA, including 1.7's |
| 3 | **An Apple Services ID** | 1.2, completely |
| 4 | **Raise B1, B4, B6 and B7** with the backend team | see below |

The direct Google Cloud link, which skips the project picker that was giving you trouble:

```text
https://console.cloud.google.com/apis/library/places.googleapis.com?project=1058454532713
```

If it says you lack permission, you need **Service Usage Admin** and **API Keys Admin** on
that project from whoever shared it with you.

### The backend asks

Seven in total, written up fully in `BACKEND-ASKS.md`. Four touch Stage 1:

| | What | Why it matters |
|---|---|---|
| **B7** | Move passwords and tokens out of URL query strings into POST bodies, and return a proper error code for unconfirmed accounts | **The security one.** 18 parameters across 18 endpoints currently put credentials in URLs, where they land in server access logs. Proven in shipping iOS code. The web signs in directly with Cognito to avoid it, but `googleSignIn` still can't. |
| **B1** | Accept Apple tokens issued to a web Services ID, not just the iOS app | Apple-only accounts can't use the website at all |
| **B4** | Accept a `WEB` platform value | Only `IOS` and `ANDROID` are allowed today |
| **B6** | Define what a web client sends for device verification, or confirm it's exempt | iOS uses DeviceCheck, which browsers don't have |

B2 (websocket), B3 (web push) and B5 (Stripe return URLs) matter in Stages 7, 8 and 5.

---

## 6. Traps that have already bitten

Keep these in mind; each one cost real time.

- **Never run `npm run build` while `npm run dev` is running.** They share the `.next`
  folder, and the dev server starts answering 500 on every page. Stop the dev server
  first.
- **After switching branches,** the type check can fail on routes that no longer exist.
  Stop the dev server and delete `.next`.
- **QA sheets in `npm run dev`, not only on a production build.** React mounts components
  twice in development and once in production. A club tiers sheet passed QA on a build and
  hung forever in dev.
- **A placeholder `.env` looks like a code bug.** Wrong Cognito credentials make public
  event and club pages return 500 locally. It was proved to be configuration, not code,
  by a differential test: same URL, real credentials → 404, placeholders → 500. If pages
  start 500ing, check `.env` before you debug anything.
- **QA on real data stops before Join, Pay, Leave or Delete.** Payments only ever with
  Stripe test keys (`pk_test_…`).
- **`.env` never travels by git or chat.** It holds real credentials. Password manager or
  encrypted note only.
- **Google sign-in and Maps only work on registered ports.** `localhost:3001` isn't on the
  Maps key's allowed list today, so use 3000.

---

## 7. The words that keep coming up

| Term | What it means |
|---|---|
| **Ticket** | One unit of work, numbered `<stage>.<n>`, e.g. 1.8. Has its own branch and PR. |
| **Stage** | A group of tickets that ship together. Nine of them, 0 to 8. |
| **Delta ticket** | The feature half-exists already; port only what iOS does differently. |
| **Spec** | What I write in step 2 of the ticket loop, before building. Lives in `ios-port/<slug>/`, which isn't in git. Copies of all 18 are in `docs/web-app/specs/`. |
| **Parity** | The website does exactly what the app does. The condition for launch. |
| **`feature/web-app`** | The trunk branch for this whole effort. |
| **B1–B7** | The seven backend changes the website needs. See `BACKEND-ASKS.md`. |
| **`npm run check`** | The full gate: API spec sync, lint, types, then all the tests. Must pass before a PR. |
| **Worktree** | A second folder checked out to a different branch, so two tickets can be worked on without switching. |
| **`defineRoute`** | The one gate every server endpoint goes through — login check, rate limit, validation, error mapping. |

---

## 8. If you only remember five things

1. **Full parity, one launch at the end.** Nothing ships early.
2. **Behaviour from the Swift source, word for word. Layout designed fresh for the web.**
3. **Questions are not a go.** Ask freely; nothing gets built until you say go.
4. **You're on Stage 1, 7 of 10 built, nothing pushed.** 1.8 and 1.9 are buildable now;
   1.2 is blocked on you.
5. **Four things wait on you**, and the Google Maps key is the one blocking actual code.

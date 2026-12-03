---
name: port-from-ios
description: Port a feature from the Togeda iOS app (SwiftUI, /Users/borislavl/Documents/SwiftUI/TogedaTest3) into this Next.js web app. It checks what fits the web and maps the iOS code, API calls, rules and copy. It writes a spec and waits for a go. Then it builds the feature with the repo's typed API client, security rules and shared UI primitives, ports the iOS unit tests to Vitest, and tests the result in Chrome at phone and desktop widths. Use when the user asks to port, transfer, bring over, rebuild, mirror or adapt an iOS feature, screen, flow or fix on the web, or names an android-handoff catalog slug for the web. Invoked as /port-from-ios <feature, description or catalog slug>.
argument-hint: "<feature, description or catalog slug>"
---

# Port an iOS feature to the web

The Togeda iOS app is the reference implementation. This skill rebuilds one of its features in app-preview so that:
- **Behaviour is identical:** the same rules, limits, states, copy and edge cases.
- **Look and flow are the web's:** the Togeda web design language, web navigation, mouse, keyboard and touch, phone through desktop.
- **It is safe and scalable:** the server calls the backend, the browser is trusted with nothing, every route is validated and rate-limited, and the UI is built on shared primitives.
- **It ships without bugs:** the iOS unit tests become Vitest tests, then `npm run check` and `npm run build` must pass, then QA in Chrome.

| What | Where |
|---|---|
| iOS repo (read-only) | `/Users/borislavl/Documents/SwiftUI/TogedaTest3`, source in `TogedaTest3/`, tests in `UnitTests/`. Never use the copies in `~/Downloads`, `~/conductor` or `~/.t3`, and never TogedaWebsite-v2. |
| Web repo | this repo. Its `CLAUDE.md` (Backend API rules 1–6) always applies. |
| Specs and log | `ios-port/<slug>/SPEC.md`, `ios-port/<slug>/api-map.md`, `ios-port/LOG.md` (gitignored) |
| References | `references/ios-map.md` (where things are in iOS) · `references/web-rules.md` (server, security, known issues) · `references/ui-adaptation.md` (design, patterns, states, accessibility) · `references/spec-template.md` |
| API mapper | `scripts/api_map.py` |

Read `references/ios-map.md` before step 3. Read `web-rules.md` and `ui-adaptation.md` in full before writing the spec, and again before you code. They hold the rules this procedure assumes.

## Procedure

### 1. Preflight
- Record the iOS SHA and branch: `git -C /Users/borislavl/Documents/SwiftUI/TogedaTest3 rev-parse --short HEAD` and `branch --show-current`. Do the same for this repo.
- Note uncommitted changes in either repo (`git status --short`). Uncommitted iOS files in scope mean the port includes work that isn't in that SHA, so say so in the spec.
- Read `ios-port/LOG.md` if it exists. If this feature was ported before, this is a **delta port**:
  - Scope it to `git -C <ios> log <logged sha>..HEAD -- <files>` and the commits' messages.
  - Port only what changed.

### 2. Scope and slug
- The feature is in `$ARGUMENTS`. If it's empty:
  - Read the Tickets table of `/Users/borislavl/Documents/SwiftUI/TogedaTest3/android-handoff/CATALOG.md`.
  - Ask which feature, suggesting tickets that aren't in `ios-port/LOG.md` and that make sense on the web.
  - Stop until the user answers.
- **Catalog slug** (or a feature that clearly matches a ticket): its block gives you the starting scope:
  - Items are the behaviour checklist.
  - Commits and Files tell you where to read.
  - Endpoints are the operations.

  If `android-handoff/<slug>/` exists, read its `01-overview.md` (rules, copy, edge cases) and `02-api-contract.md`. They were written from the source, so they are a head start. **The Swift source still wins.**
- **Otherwise** pick a short kebab-case slug. If `ios-port/<slug>/` exists, ask whether to refresh that spec or use a new slug.
- **Split anything too big** for one reviewable change, such as a whole chat or create-event flow. Propose the split, then port one part.
- Size it S (one screen or rule set), M (a few screens or new routes) or L (a flow across several screens).

### 3. Map the iOS feature
- **Locate the code.** For M and L features, run up to 3 `Explore` agents in parallel: screens and sheets; view models and rule files; networking and models. Use `references/ios-map.md` to aim them.
- **Read the core files yourself:** every view, view model and rule file the feature uses, and the related `UnitTests/*Tests.swift`. A subagent's summary drops the details a port depends on: copy, limits, edge cases, state transitions.
- **Read the history:**
  - `git -C <ios> log --format='%h %ad %s' --date=short -i --grep='<keyword>'` and `git -C <ios> log --format='%h %s' -- <key files>`.
  - Then read the full messages with `git show -s <sha>`. They are detailed behaviour specs, clause by clause.
- **Read the decisions:**
  - `~/.claude/projects/-Users-borislavl-Documents-SwiftUI-TogedaTest3/memory/MEMORY.md` and the memories that touch this area.
  - Any `*-Backend-Ticket.md` at the iOS repo root for the feature.
- **Skip what isn't really there:**
  - Note iOS pieces that are unfinished (UI only, not wired up) or dead (see ios-map), and leave them out.
  - Port the final behaviour, not the commit history.

### 4. Check the web fit
Classify every piece (screen, action, rule) as one of:

| Verdict | Meaning |
|---|---|
| port as is | Same behaviour, web UI. |
| adapt | Same behaviour, a different interaction (a sheet becomes a dialog, a swipe becomes a menu); `ui-adaptation.md` has the table. |
| substitute | A native capability with a web stand-in (GPS → geolocation on a user action, EventKit → calendar link plus .ics, camera → file input); `ios-map.md` has the table. |
| app-only | No honest web version (push, iOS-only payments UI, …) → `StoreModal` / "Manage in app". |
| out of scope | Togeda staff admin tools (unless asked), dead views, unfinished pieces. |
| **blocker** | Live updates over the STOMP websocket, an operation the backend doesn't have, or a needed web surface that doesn't exist (signed-in navigation, an account area). |

Then compare with what the web already has (step 5). If the feature is partly there, the port is the **parity gap**: list each iOS behaviour the web lacks or does differently.

Report blockers and app-only pieces to the user **before** writing the spec, with the facts. Continue with the rest only if they agree.

### 5. Map the web side
- Find what to reuse:
  - the feature's slice in `src/features/<slice>/` (its README says what it owns), shared UI in `src/components/` (primitives in `ui/`, shared page pieces in `entity/`), and the building blocks in `docs/web-app/ARCHITECTURE.md` §10
  - services (`src/lib/api/services/`), routes (`src/app/api/`), the browser clients (`src/lib/app-api/<domain>.ts`) and `src/lib` helpers (`format/`, `links/`, `app-api/schemas/`)
- Find where the feature plugs in: which page, which component, which entry point.
- Note every item in `web-rules.md` § Known pre-existing issues that the feature touches.

### 6. Map the API
```bash
python3 -I "$(git rev-parse --show-toplevel)/.claude/skills/port-from-ios/scripts/api_map.py" <ios view models, views and rule files> > ios-port/<slug>/api-map.md
```
- Pass the files that make calls (usually the view models), not only the views. Read the "Not resolved" and "Helpers" lines by hand.
- **Missing from the web spec:** the spec needs refreshing with `/update-openapi`. CLAUDE.md rule 5 decides prod or dev, so ask the user before running it.
- **Not on prod**, or schema fields only in the web spec: the feature must stay dormant on prod (`web-rules.md` § Dormant on prod). Find the data signal that gates it. If there's none, it's an open question.
- **Not wrapped yet:** these become new service functions (CLAUDE.md § How to add an endpoint).

### 7. Write the spec
Write `ios-port/<slug>/SPEC.md` from `references/spec-template.md`. The bar:
- **Copy:** every user-facing string, verbatim from the Swift source.
- **States:** every state for every screen and sheet (`ui-adaptation.md` § states).
- **Rules:** numbered and testable, each citing `file:line` or a commit. Limits, rounding, money and time zones spelled out.
- **API:** every operation with its route, validation, rate limit, response shape, errors → UI, and prod status.
- **Web flow:** URLs, entry points, the signed-out path, back and reload, mobile vs desktop. Every iOS → web adaptation, with its reason.
- **Security review** for each route and action (`web-rules.md` checklist).
- **Acceptance criteria and tests:** each relevant iOS test restated, with the Vitest file it becomes.
- **QA script:** the steps and data needed.

### 8. Approval gate
Give the user, in chat:
1. **How it will work**, in simple steps from the user's side ("a visitor opens the event, taps Get tickets, …"), then what changes on the server. This is not a file list.
2. **What is adapted or left out,** and why: one line each.
3. **Open questions**, with the facts found (files, what differs, consequences) and the options. Use AskUserQuestion when there are choices, and write what it shows in plain words (see "When asking the user anything" below); the file-level facts stay here in the spec.
4. The spec's path.

Then stop. Start coding only after an explicit go. A question or a comment is not a go: answer it, update the spec, and wait again.

### 9. Implement, phase by phase
Order:
1. aliases (`src/lib/api/types.ts`), services, zod schemas (`src/lib/app-api/schemas/<domain>.ts`)
2. routes and the browser client (`src/lib/app-api/<domain>.ts`)
3. pure logic in `src/features/<slice>/logic/` plus its Vitest tests
4. the UI primitives the feature needs (`src/components/ui/`)
5. screens and components
6. entry points and wiring

- After each phase, run `npm run check` and fix everything before moving on.
- Follow CLAUDE.md (backend rules, "How to add an endpoint"), `web-rules.md` (every route checklist item) and `ui-adaptation.md` (tokens, primitives, states, accessibility).
- **Logic ported from iOS** (rules, formatting, state machines, paging) goes into pure TypeScript modules with no React or server imports, so it can be tested. Port each matching iOS test case as a Vitest case with the same inputs and expected outputs. When a rule has no iOS test, write cases from the spec's rules.
- **Scope:**
  - Keep changes to what the feature needs.
  - Don't refactor neighbouring code. Note follow-ups for the report instead.
  - If you must touch a known issue to make the feature work, ask first.
- **No new dependencies without asking.**

### 10. Verify
1. **`npm run check`** (spec sync, lint, `tsc`, Vitest) and **`npm run build`** both pass. Report failures with their output; never skip them.
2. **Chrome QA. Run it automatically**; the user has chosen this.
   - **Setup:**
     - Load the Chrome tools in one `ToolSearch` call (`tabs_context_mcp`, `tabs_create_mcp`, `navigate`, `computer`, `read_page`, `find`, `form_input`, `resize_window`, `read_console_messages`, `read_network_requests`, `javascript_tool`).
     - Start `npm run dev` in the background, unless something already answers on port 3000.
     - Call `tabs_context_mcp` first, then work in a new tab.
   - **What to check:**
     - Walk the spec's QA script at **390 × 844, 768 × 1024 and 1280 × 800**.
     - Cover every state you can reach, and check that nothing overflows, overlaps or shifts.
     - Make one keyboard-only pass: Tab order, visible focus, Enter and Escape, and focus returning after dialogs close.
     - After each flow, read the console (`pattern` for errors and warnings) and the network requests (no 4xx or 5xx you didn't intend, no request carrying data it shouldn't).
     - Check that the feature stays dormant on prod: when it gates on dev-only data, look at a page without that data and confirm nothing changed.
   - **Safety:**
     - Use only test data and accounts the user provides. Ask for a test account when a flow needs one, and never register accounts or type credentials the user didn't give you.
     - Complete a payment only when the publishable key the backend returns starts with `pk_test_`, using card `4242 4242 4242 4242`. Otherwise stop at the Pay button.
     - Never trigger `alert`/`confirm` dialogs.
     - Don't run destructive actions (leave, delete, ban) except on data the user named for testing.
     - If the browser tools fail 2–3 times, stop and ask.
   - **Fix and repeat:** fix what QA finds, then rerun `npm run check` and the affected QA steps.
3. **Fresh-eyes review** for M and L ports. Spawn one `general-purpose` agent. Give it:
   - the spec path
   - the diff (`git diff` plus new files)
   - the iOS files to compare against
   - `references/web-rules.md`

   Ask it to find behaviour that differs from iOS, missing states, and security or race problems, each with `file:line`. Verify each finding yourself before acting on it.

### 11. Report
- **In chat, short:**
  - what now works on the web
  - each adaptation, and each piece left out or app-only, with the reason
  - the tests added and the QA results, by width, including what you couldn't test
  - new primitives created
  - pre-existing issues touched or found
  - follow-ups
- **Append to `ios-port/LOG.md`:**
  ```
  - <YYYY-MM-DD> · `<slug>` · iOS `<sha>` · <one line: what was ported>
  ```
- **Don't commit unless asked.** If asked, match the repo's commit style (`git log`) and the session's attribution lines.

## Rules

- **Behaviour is fixed, look and flow are the web's.**
  - Port rules, limits, states, copy and edge cases exactly.
  - Never copy SwiftUI layout literally, and never prescribe iOS styling.
  - When iOS behaviour and web convention clash (a gesture, a full-screen cover), keep the behaviour and choose the web pattern. Record it in the spec's adaptation table.
- **Source beats prose.** When a commit message, a handoff doc or memory disagrees with the Swift source, the source wins. Say so in the spec.
- **Read-only outside this repo.** Never write to the iOS repo (including `android-handoff/` and its catalog) or to the Android repo. Write only in this repo, and specs only under `ios-port/`.
- **Spec first, code after a go.** No app code before step 8's explicit go.
- **CLAUDE.md wins on backend rules:**
  - Only the server calls the backend.
  - Types come from the spec.
  - Never hand-edit `openapi/openapi.yaml` or `src/lib/api/generated/`.
  - Anything dev-only stays dormant on prod.
- **Shared primitives over copies.**
  - New UI uses `src/components/ui/`, creating a primitive the first time a feature needs it.
  - Never paste another modal shell, spinner, button style or icon path.
- **Every state, every width, keyboard included.** A state in the spec that the browser QA didn't reach is reported as untested, not as done.
- **No unfinished iOS work as done.** If the iOS code shows a piece is UI-only or not wired up, leave it out and say so.
- **Surgical changes.** Don't refactor or fix unrelated code. Report pre-existing issues, and fix them only with the user's OK.
- **When asking the user anything,** use plain, everyday words and keep it short: what the choice changes for a person, what can go wrong, and which option you recommend. The facts stay exact, but file names, line numbers, error codes and protocol names belong in the spec, not in the question.

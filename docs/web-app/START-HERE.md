# Start here: continuing the Togeda web app

You're picking up the port of the Togeda iOS app to the web, in this repo, on branch `feature/web-app`.
- **Stage 0, the foundation, is done** (merged on 2026-12-04).
- **You continue with Stage 1** (accounts and profiles), then Stages 2 to 8, until the web matches the app. Launch happens once, at the end.

> **Stay in the test environment while you test.** You may test on production too, but the test environment is the recommended place.
> - Point `BACKEND_URL` at the test backend the owner gives you (the docs call it "dev"). Check it in your `.env` before you run anything.
> - Use test accounts and Stripe test keys (`pk_test_…`).
> - When you do test on production (`https://api.togeda.net`), remember it's real people's data. Stop before anything that changes it: joining, paying, leaving or deleting.

Read this page once, then these three, in order:
1. `CLAUDE.md` (repo root): the rules, plus what each Stage 0 ticket left.
2. `docs/web-app/ARCHITECTURE.md`: the decisions and why.
3. `docs/web-app/ROADMAP.md`: every ticket, with its iOS files and endpoints.

## 1. Ask the project owner for

- **Access:**
  - write access to `TogedaNET/app-preview`;
  - read access to `TogedaNET/TogedaTest3`, the iOS app and the reference for every behaviour.
- **The test environment's `.env` values.** `.env.example` lists the names. Never commit `.env` or paste its values anywhere.
- **The test backend's address, and test accounts there.** Ask for two: the QA events and clubs are hosted by the owner's account, so testing as a buyer needs another one.
- **Your localhost port on Google's side.** Google sign-in works only on ports registered on the OAuth client. Maps (from ticket 1.4) works only on ports in the Maps key's allowed referrers, and that list doesn't include `localhost:3001` today.
- **Stripe test keys** (`pk_test_…`). Never use live keys.
- **The state of the backend tickets B1, B4 and B7** (ROADMAP, "Backend tickets"). Stage 1 waits on them (section 4). Their full write-ups are in the owner's `backend-tickets/` folder, which is not in git.

## 2. Set up

```bash
git clone https://github.com/TogedaNET/app-preview.git
cd app-preview
git checkout feature/web-app
npm install
cp .env.example .env
```

Fill in `.env` with the owner's test-environment values, and check that `BACKEND_URL` is the test backend. Then:

```bash
npm run check
npm run dev
```

- `npm run check` runs the spec sync, lint, types and tests (417 tests at the end of Stage 0). It must pass before you change anything.
- Stage 0 was built on Node 24.
- Clone the iOS app anywhere: `git clone https://github.com/TogedaNET/TogedaTest3.git`. It's **read-only** for this work, so never change it from here.

**If you use Claude Code** (the repo is set up for it):
- The docs name the owner's iOS folder, `/Users/borislavl/Documents/SwiftUI/TogedaTest3`. Tell Claude where yours is, in your own `~/.claude/CLAUDE.md`:
  ```
  The Togeda iOS repo is at <your path>. Wherever app-preview's docs or skills say
  /Users/borislavl/Documents/SwiftUI/TogedaTest3, use <your path> instead.
  ```
- Also set `TOGEDA_IOS_ROOT=<your path>` in your shell profile. The port skill's API mapper (`.claude/skills/port-from-ios/scripts/api_map.py`) reads it.
- The two project skills come with the repo: `/port-from-ios` and `/update-openapi`.

## 3. How each ticket goes

This is the same flow Stage 0 used:

1. **Branch** `web/<n.m>-<slug>` off `feature/web-app`, for example `web/1.3-media`. A ticket that builds on one that isn't merged yet branches off that ticket's branch.
2. **Run `/port-from-ios <slug>`.** It reads the iOS code and writes a spec to `ios-port/<slug>/SPEC.md`, then stops. `ios-port/` is gitignored, so it stays on your machine.
3. **Read the spec, answer its open questions, and say go.** Nothing gets built before that.
4. **It builds the ticket.** It ports the iOS unit tests to Vitest, then runs `npm run check` and `npm run build`, then QAs in the browser at 390 × 844, 768 × 1024 and 1280 × 800, with a keyboard pass.
5. **Open a PR** into `feature/web-app`, or into the branch it builds on.
6. **Update the docs:**
   - tick the ticket's Status in `ROADMAP.md`;
   - add a short "what it left" entry to the Status block at the top of `CLAUDE.md`, as every Stage 0 ticket did, so the next ticket starts from facts.

Without Claude Code, follow the same steps by hand. The skill's checklists are in `.claude/skills/port-from-ios/references/`:
- `web-rules.md` for the server and security;
- `ui-adaptation.md` for the design and the states.

## 4. Stage 1 order

| Ticket | Can start |
|---|---|
| 1.3 `media` | now |
| 1.4 `places` | now (it needs your port on the Maps key) |
| 1.1 `auth-pages` | when backend ticket B7 is on prod. If it isn't, ask the owner whether to wait or build on today's sign-in. |
| 1.2 `apple-sign-in` | after 1.1, once B1 is done and there's an Apple Services ID |
| 1.5 `onboarding` | after 1.1, 1.3 and 1.4 (only the device type waits on B4) |
| 1.6 `account-block` | now: backend ticket B6 is decided, and it needs only `fetchBlockCase` and `appeal`, already on prod |
| 1.7 `my-profile` | after 1.5 |
| B6: the web key and the visitor's IP (a small change, not a ticket) | as soon as the owner passes on the key from the backend. First check how the host reports the visitor's real IP (ARCHITECTURE §4, Blocks). |
| 1.8 `edit-profile`, 1.9 `user-profile`, 1.10 `settings` | after 1.7; these three can run side by side |

**Working on tickets in parallel:**
- It's fine when they touch different files. Give each ticket its own git worktree.
- When you merge them, expect conflicts only in the docs: the `CLAUDE.md` Status block and the ROADMAP Status column.

## 5. Closing a stage

When all of a stage's tickets are done:
1. **Merge** every ticket branch into `feature/web-app`, fixing conflicts there.
2. **Check:** run `npm run check`, `npm run build` and a quick browser smoke test on the result, then push it.
3. **Clean up:** delete the stage's ticket branches, locally and on GitHub, and their worktrees.

Then:
- The next stage branches off `feature/web-app` only.
- `develop` and `master` stay untouched until launch (ticket 8.6).
- Whenever `develop` changes, merge it into `feature/web-app`.

## 6. Rules that are easy to miss

The full list is in `CLAUDE.md`. These are the ones that matter most:
- **Behaviour is iOS's; look and flow are the web's.**
  - Rules, limits, states and copy come from the Swift source, word for word.
  - Never copy a SwiftUI layout.
- **Only our server calls the backend.**
  - The checked-in API spec is prod's. Refresh it with `/update-openapi prod`.
  - An endpoint that exists only on dev waits until it reaches prod.
- **Share links stay exactly as iOS builds them:** `https://app.togeda.net/in-app/event?id=…`, made by `shareUrl()`. The installed app opens them, so never change their shape.
- **No new dependency without the owner's OK.** The approved ones are listed in `CLAUDE.md`.
- **The design is dark-only, with Geist.**
  - Colours come from role tokens and icons from `Icon`.
  - No shadows.
  - Tests enforce these rules.
- **Not on the web:** Togeda staff admin tools, and what ROADMAP "Not on the web" lists.

## 7. Traps we hit in Stage 0

- **`npm run build` and `npm run dev` share the `.next` folder.** A build while the dev server runs breaks that server: every page answers 500. Stop the dev server first, or build in a separate worktree.
- **After switching branches,** `npm run check` can fail in `tsc` on routes that no longer exist. With the dev server stopped, delete `.next`.
- **Redirects in `src/middleware.ts` need an absolute URL:** `NextResponse.redirect(new URL(path, req.nextUrl), status)`. A relative `Location` answers 500. Next still sends a same-origin one to the browser as a relative path.
- **`redirects()` in `next.config.js` always carries the query string along.** That's why the old `/event?id=` and `/club?id=` redirects live in the middleware.
- **React's development mode mounts every new component twice; a production build doesn't.** The club tiers sheet passed QA on a build and hung on its loading state in `npm run dev`: a read that takes the abort signal is cancelled when its last `useQuery` reader leaves, and the sheet's disabled reader left during that second mount. Flow reads a disabled reader watches don't take the signal (`readFresh` in `src/lib/query/client.ts`). QA sheets in `npm run dev` as well as on a build.
- **QA on real data stops before Join, Pay, Leave or Delete.** Payments only with Stripe test keys.
- **The pre-commit hook runs `next lint --fix`.** The `<img>` warnings and a few unused names (`mapSrc`, `ReactNode`) predate Stage 1.

## 8. What only the owner has

- **`ios-port/`:** Stage 0's specs and QA notes. What later tickets need from them is already in `CLAUDE.md` and the ROADMAP. Ask for a copy if you want the detail.
- **`backend-tickets/`:** the full backend ticket write-ups.
- **The owner's Claude memory**, including the iOS decision notes that `/port-from-ios` reads when it finds them. The skill works without them: the Swift source and its commit messages are the reference.

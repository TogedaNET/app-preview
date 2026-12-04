# SPEC.md template

The spec for one port lives at `ios-port/<slug>/SPEC.md` (gitignored). Write it before any code, from the iOS source you read yourself.

- Replace every `<…>` and delete the *italic* guidance.
- Drop a section only when it truly doesn't apply, and then write "n/a: <why>".
- Keep it as short as the feature allows. A small feature fits on two screens; a large one is split into phases.

Save the `scripts/api_map.py` output next to it as `ios-port/<slug>/api-map.md`.

````markdown
# <Feature name>: iOS → web

iOS `<sha>` on `<branch>` · web `<sha>` on `<branch>` · <date> · size S | M | L
<If this is a delta port: "Delta since iOS `<previous sha>` (ios-port/LOG.md)".>

## Context
*What the feature does, who uses it (guest, participant, host, member, admin), where it sits in the journey, and why it matters on the web specifically (for example: link-preview visitors can now do X without the app).*

## iOS sources read
| File | What it decides |
|---|---|
| `TogedaTest3/<path>.swift` | <…> |

*Also list: commits (`<sha>` subject), memories, handoff package files, backend tickets and unit tests used.*

## Glossary
*Every domain term with one meaning, used the same way in every section and in the UI copy.*

## Web-fit check
| Piece | Verdict | Web approach |
|---|---|---|
| <screen, action or rule> | port as is / adapt / substitute / app-only / out of scope / **blocker** | <one line> |

*Blockers and app-only pieces need the user's decision before phase 1.*

## Behaviour (per screen or sheet)
### <Screen>
- **Entry points:** <where users reach it on iOS → where on the web>
- **Who sees what:** <roles and conditions>
- **Walkthrough:** <step by step: what the user sees, does, and what happens>
- **States:** loading · empty · error · success · disabled · processing · signed out · removed or blocked · not found · dormant on prod *(say how each looks, or why it can't happen)*
- **After it's done:** <what else updates: the page, counts, other components>

## Rules
*Numbered and testable. Limits, ordering, rounding, money, time zones, permissions, what the server decides vs the client. Each one cites its source.*

1. <rule> — `TogedaTest3/<file>.swift:L<n>` or commit `<sha>`

## Exact copy
| Where | iOS text (verbatim) | Web text (if different, with why) |
|---|---|---|

## API contract
*From `api-map.md`: the table of operations, then per operation:*

### `<operationId>`: `<METHOD> <path>`
- **Used for:** <action>
- **Web route:** `src/app/api/<route>/route.ts` (new / exists) · rate limit `<key>` <n>/min · auth: user / public
- **Request:** `<Schema>`, validated by `<zodSchema>` (bounds: <…>)
- **Response to the browser:** `<Type>` (a `Pick` of `<Schema>`: <fields>)
- **Errors → UI:**

| Status / code | Meaning | UI |
|---|---|---|

- **Prod:** on prod / dev-only → gated by <data signal>

## Web flow design
- **URLs:** <new routes and query params; the `/in-app/` twin if shareable>
- **Entry points on the web:** <buttons and links, and where they sit>
- **Signed-out path:** <what a visitor sees; AuthModal then resume>
- **Back, reload, share:** <what survives a reload; what the back button does>
- **Mobile vs desktop:** <layout at 390 / 768 / 1280; sticky bars; sheet or dialog>

## Adaptation decisions
| iOS pattern | Web pattern | Why |
|---|---|---|

## Security and abuse review
*Per route and action: who can call it, what stops repeats (rate limit, disable while pending), what the browser is trusted with (nothing that matters), what data leaves the server and why, ban and block handling, races. Also list every known issue from `web-rules.md` the feature touches.*

## Reuse and new code
- **Reuse:** <existing components, services, routes, `*Api` clients, `lib` helpers>
- **New primitives in `src/components/ui/`:** <which, and their props>
- **New files:** <short list>
- **Changed files:** <short list>

## Phases
*Each phase leaves `npm run check` green and the site working. A small feature can be one phase.*

| # | Goal | Files | Done when |
|---|---|---|---|
| 1 | Services, aliases, schemas, routes, `*Api` clients | | |
| 2 | Pure logic plus Vitest tests | | |
| 3 | UI primitives and screens | | |
| 4 | Entry points and wiring | | |

## Acceptance criteria
- [ ] <testable statement>
*Every relevant iOS unit test becomes a criterion with its inputs and outputs, and a Vitest file: `src/features/<slice>/logic/<name>.test.ts` ← `UnitTests/<Name>Tests.swift`.*

## QA script (Chrome, run automatically)
- **Data needed:** <events, clubs or accounts on the dev backend; ask the user for test accounts>
- **Widths:** 390 × 844, 768 × 1024, 1280 × 800
1. <step> → <expected>
- **Keyboard-only pass:** <flow>
- **Prod check:** <how to confirm it is dormant with `BACKEND_URL=https://api.togeda.net`>

## Open questions
*Each one states the facts found (files, what differs, consequences) and the options.*
````

# Backend ticket reviews — B4 and B5

**Date:** 2026-12-10
**Reviewed:** the backend team's reply to B4 (`WEB` platform value), and the B5 ticket
(Stripe `getOnboardingLink` platform parameter).
**Method:** two independent review sessions, each asked to check every claim twice.
Every finding below was then re-verified by hand against the files before being written here.
**Changes made:** none. No code was edited, nothing was committed, the spec was not refreshed.

---

## In short

B4 is **done and done correctly** — `WEB` is live on production, and the dangerous part
(the web silently inheriting the iOS device-blocking switch) is genuinely handled. Their
reply contains one factual error, and that error is one we gave them.

B5 is **on track but incomplete in one important way**: its 403 ownership check is filed as
an open question, when it is the part of the ticket that protects people's payout details.
Nothing on the web is at risk today, because the web has no wallet yet.

---

## Review 1 — B4, the `WEB` platform value

### What was tested, and how

The reply arrived as an image-only PDF with no text layer. It was rendered to images and
read visually — nothing was inferred from the filename or guessed. It is 2 pages.

Their claims were then checked against three independent sources:

| What | How it was checked | Result |
|---|---|---|
| `WEB` accepted on `/app/config` | live production API, read-only | confirmed |
| `WEB` rejected on `versions-supported` | live production API, observed 400 | confirmed |
| Separate `ClientPlatform` enum, `DeviceType` untouched | the server's own 400 text names the Java types | confirmed |
| `UserDto` is input-only | the checked-in spec: referenced exactly once, at line 1099 | confirmed |
| No response schema carries `deviceType`/`platform` | full search of the spec — 4 occurrences, all inputs | confirmed |
| `offPlatformLinks` identical for `WEB` | byte-compared against iOS's — v2, 55 rules | confirmed |
| `deviceBlocking.enabled: false` for `WEB` | live production API | confirmed |

### The result that matters

Live production, right now:

| `platform` sent | `deviceBlocking.enabled` returned |
|---|---|
| `IOS` | true |
| `ANDROID` | true |
| `WEB` | **false** |
| omitted | true — "missing means IOS" still holds |

The iOS switch is currently **on**. So `WEB → false` is a real divergence, not a test that
passed because everything happened to be off. This was the third and most serious
consequence raised in the original ticket, and it is handled.

**Note on the checked-in spec.** `openapi/openapi.yaml` is dated 2026-12-03; their PRs
merged 2026-12-09. So our copy has no `WEB` — that is our file being six days old, not a
problem with their work. Production was verified directly instead, read-only, without
refreshing the spec.

### Their one error — which we caused

Their reply says to switch `addBasicInfo` "**from `IOS`**" to `WEB`, and that sign-ups will
show as `WEB` "instead of `iOS`".

**We send no `deviceType` on `addBasicInfo` at all.** It is omitted deliberately
(`src/features/onboarding/logic/answers.ts:133-134`), and `answers.test.ts:182` asserts it
is absent — that test will fail the moment we add the field.

The error traces back to our own ticket. `docs/web-app/BACKEND-ASKS.md:196` says "the web
reports itself as `IOS`, which is what it does today". That is true for `/app/config` and
false for `addBasicInfo`. They inherited our mistake, so the correction is ours to make.

---

## Review 2 — B5, the Stripe onboarding link

### What was tested, and how

Only the tail of the ticket was available (release order, test plan, acceptance criteria,
open questions); the body is not stored anywhere in the repo. The review worked from the
tail plus the specs and our own code.

| Acceptance criterion | Status |
|---|---|
| `platform` on `getOnboardingLink` in the **prod** spec | not yet — correctly, per their own release order |
| Same parameter on the **dev/test** spec | present: `in: query`, `required: false`, `enum: [IOS, ANDROID, WEB]` |
| `WEB` returns to `/settings/wallet?stripe=return`, refreshes to `?stripe=refresh` | not externally visible — needs their tests 1–2 |
| No free-form URL or path parameter | **met** — every `/stripe/*` parameter is an id, a known scalar, or the new enum |
| Other callers unchanged | structurally sound; needs their test 3 |
| 403 for another user's `accountId` | **unverified — see below** |

Both onboarding endpoints were confirmed to reject unauthenticated calls (401).

### The ownership check is the whole ticket

The ticket lists the 403 check under "open questions". It belongs at the top, because the
chain it protects against is real in the contract:

1. `stripeAccountId` sits on `UserInfoDto` — `openapi/openapi.yaml:19610`, inside the schema
   that starts at line 19549.
2. `UserInfoDto` is the response body of `GET /users/{userId}` (`getUserInfo`,
   `openapi.yaml:9674`) — the same endpoint used to view **other people's** profiles.
3. So any signed-in person can read a stranger's Stripe account id.
4. `GET /stripe/connect/onboarding-link/{accountId}` returns a Stripe **Account Link**,
   which is a bearer credential: whoever opens that URL gets the hosted onboarding flow for
   that connected account — identity details and payout bank account.

**What is and isn't known.** The chain exists in the contract. Whether the backend already
blocks step 4 for someone else's account was **not** established — that needs two accounts
and a token. This is a question to put to them, not a confirmed hole.

**"403 is in the spec" proves nothing.** 403 is Springdoc boilerplate on 229 of the 232
paths. That acceptance criterion has to be worded as verified-by-test, not
verified-by-spec.

**Our side does not leak it.** `toPublicUser` in `src/features/profile/server/user.ts` is a
field-by-field allowlist, and `user.test.ts:74` asserts `stripeAccountId` never reaches the
browser.

### Nothing on the web can strand a user today

`/settings/wallet` renders "Your wallet is coming to the web" and
`src/features/wallet/` contains only a README — ticket 5.1 builds the real wallet. Nothing
reads `?stripe=return` or `?stripe=refresh`, there is no focus re-check and no link
opening, but none of that can hurt anyone, because the web never produces an onboarding
link. It becomes a live dead end only once the `WEB` return URL reaches production and 5.1
ships without handling the parameter.

For 5.1, the infrastructure the ticket assumes does exist: `refetchOnWindowFocus: true`
(`src/lib/query/client.ts:45`) and a `visibilitychange` precedent
(`src/features/account-block/hooks/useBlockCase.ts:89`).

---

## What could not be tested here, and why

| Claim | Why not |
|---|---|
| The Stripe 403 ownership check | needs two accounts and an access token |
| Device-blocking enforcement never reads `platform`/`deviceType` | the backend source snapshot is not on this machine; iOS corroborates it client-side (`AuthService.swift:23-32` sends the check as a header, and `DeviceCheckManager.swift` never mentions `platform`), but the server side rests on their word |
| `addDeviceTokenForUser?deviceType=WEB` returns 400 | `WEB` is absent from the prod enum, but auth runs before parameter conversion, so an unauthenticated probe returns 401 — the 400 is inference |
| Mixpanel records `os = WEB` | would need a real profile-creating sign-up |
| Stripe return/refresh URLs | needs completing an onboarding flow |

---

## What you can test yourself

Ordered by value. The first one is the only one that matters for safety.

### 1. The Stripe ownership check

**The easy route: just ask them.** This is **step 5 of their own test plan** — "calling
`getOnboardingLink` or `getOnboardingStatus` with another user's account id → 403". So the
question is simply: *did you run step 5, and what did it return?* If they ran it, you need
nothing else.

**To confirm it independently**, on the **test** environment, with two accounts A and B:

1. Sign in as A and get A's access token.
2. Read B's profile as A, and look for a Stripe account id in the response:

```bash
curl -s "http://test-env-11.eba-mjv4k9hc.eu-central-1.elasticbeanstalk.com/users/<B-user-id>" -H "Authorization: Bearer <A-token>" | grep -i stripe
```

3. If that returns an account id, ask for B's onboarding link using A's token:

```bash
curl -s -o /dev/null -w '%{http_code}\n' "http://test-env-11.eba-mjv4k9hc.eu-central-1.elasticbeanstalk.com/stripe/connect/onboarding-link/<B-account-id>" -H "Authorization: Bearer <A-token>"
```

**Expected: `403`.** If you get `200`, open nothing — the response body is a working link
into B's payout setup. Report it and stop.

Do this on the test environment, not production. Use your own two accounts.

### 2. `addDeviceTokenForUser` with `WEB`

Any signed-in token will do. Expected: `400`, not a silent accept.

```bash
curl -s -o /dev/null -w '%{http_code}\n' -X POST "http://test-env-11.eba-mjv4k9hc.eu-central-1.elasticbeanstalk.com/notifications/add-device-token?deviceType=WEB" -H "Authorization: Bearer <your-token>"
```

### 3. What Mixpanel actually records

Since we send no `deviceType` on sign-up, look at a recent web sign-up in Mixpanel and
check what the `os` property says today — absent, `iOS`, or something else. Their reply
assumes we send `IOS`; we don't. This decides whether step 4 of their web checklist is
worth doing at all.

### 4. The Stripe return URLs

On the test environment, request an onboarding link with `?platform=WEB`, complete the
flow, and see where Stripe sends you. Expected:
`https://app.togeda.net/settings/wallet?stripe=return`, and `?stripe=refresh` when the same
link is opened twice. This is their tests 1–2.

---

## Questions for the backend team

1. **Is the ownership check live?** Can user A call `getOnboardingLink` or
   `getOnboardingStatus` with user B's `accountId`? A stranger's account id is readable from
   their profile, and the link is a bearer credential to their payout setup. Did test 5 run?
2. We send **no** `deviceType` on `addBasicInfo`. What `os` do those sign-ups get in
   Mixpanel today? Your "instead of `iOS`" assumes we send `IOS`.
3. Confirm `addDeviceTokenForUser?deviceType=WEB` returns 400 rather than being ignored —
   auth runs first, so we cannot observe it.
4. Will `versionsSupported` stay on `DeviceType`, or move to `ClientPlatform`? There are now
   two platform enums that disagree: `ClientPlatform` has `WEB`, `DeviceType` does not.
5. `WEB` receives the same 24 `TICKETING` anti-steering rules as iOS. Deliberate? The web
   has no App Store obligation.
6. When does `clubChannels` reach production, and should the web read its absence as
   `false`?
7. Can you point us at the device-check code path showing `platform`/`deviceType` are never
   read by it? It is the only claim we cannot verify.
8. Is B5 finished and awaiting release? The dev spec already has the `platform` parameter.

---

## Fixes owed on our side

| What | Where |
|---|---|
| "the web reports itself as `IOS`" — true for `/app/config`, false for `addBasicInfo` | `docs/web-app/BACKEND-ASKS.md:196` |
| Same `B4` note repeated | `src/lib/config/README.md:11` |
| ROADMAP says the Stripe link opens in the **same** tab; the ticket says a new one | `docs/web-app/ROADMAP.md:815` |
| When 5.1 lands, `/settings/wallet` must read `?stripe=return` and `?stripe=refresh` | ticket 5.1 |

One thing to record for later: iOS claims universal links for `app.togeda.net`. The
association file currently covers only `/in-app/*`, so `/settings/wallet` is safe — but
widening it to `/*` would make an iPhone swallow web Stripe returns.

## Note on refreshing the spec

Production's contract can be checked read-only with `curl` against the live API and its
`/v3/api-docs`. Refreshing `openapi/openapi.yaml` is only needed when we actually start
sending `platform=WEB` — and it must be the **prod** refresh, since the dev spec already
carries unshipped B5 surface that must not be checked in (CLAUDE.md rule 5).

When that refresh happens, expect a **4,764-line** textual diff for what is only **three**
semantic changes — the rest is Springdoc reordering `403`/`404`/`500` keys.

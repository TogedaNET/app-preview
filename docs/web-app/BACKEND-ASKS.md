# Backend asks for the web app

**For the backend team. 8 December 2026.**

Togeda is being rebuilt for browsers — the same app as iOS, at `app.togeda.net`,
sharing the existing backend and the same OpenAPI spec. Most of it needs nothing new
from you: the web calls the same endpoints iOS does.

Four things do. They are listed worst-first, not in ticket order.

**One of them is mostly not a web request at all.** Item 1 describes something the
iOS and Android apps are doing in production right now. It was found while
specifying the web's sign-in. The web has routed around most of it, but not all —
see the last part of item 1.

| # | What | Who it affects today | Blocks |
|---|---|---|---|
| **1** | Passwords, tokens and reset codes travel in URL query strings — 18 parameters across 18 endpoints | **iOS and Android, in production**, and the web in one place | nothing, but see below |
| **2** | Apple sign-in rejects web identity tokens | Apple-only users, on web | web ticket 1.2 |
| **3** | Device blocking has no web story | blocked users, on web | part of web ticket 1.6 |
| **4** | No `WEB` value for the device type | nobody visibly | nothing |

---

## 1. Credentials are travelling in URL query strings

**Verified against the checked-in production spec**, not inferred. We swept the whole
spec rather than the sign-in endpoints alone, and it is wider than it first looked —
**18 sensitive parameters, every one `in: query`**:

| Endpoint | Parameters in the URL | Severity |
|---|---|---|
| `POST /users/changePassword` | `prevPassword`, `newPassword` | **worst** — two working passwords |
| `POST /cognito/login` | `email`, `password` | password |
| `POST /cognito/confirmForgotPassword` | `userEmail`, `newPassword`, `confirmationCode` | a new working password |
| `POST /cognito/refreshToken` | `refreshToken` | long-lived credential |
| `POST /cognito/appleSignIn` | `appleIdToken` | identity token |
| `POST /cognito/googleSignIn` | `googleIdToken` | identity token |
| `POST /cognito/confirmSignUp` | `confirmationCode` | account-activation code |
| `POST /cognito/resendEmailConfirmationCode` | `email` | personal data |
| `POST /cognito/forgotPassword` | `email` | personal data |
| `POST /cognito/isUserRegisteredFromThirdParty` | `email` | personal data |
| `GET /cognito/userExistsWithEmail` | `email` | personal data |
| `POST /notifications/add-device-token` | `token` | push token |
| `DELETE /notifications/remove-device-token` | `token` | push token |
| `GET /users/generatePresignedPutUrl` | `keyName` | low |
| `POST /posts/{id}/tryToJoinPost` | `promoCode` | low |
| `GET /posts/{id}/tickets/{id}/fees` | `promoCode` | low |
| `GET /stripe/connect/get-payment-sheet/...` | `promoCode` | low |

Most are `POST` endpoints taking their secrets in the URL rather than the body, which
is the part that is simply a mistake — a `POST` already has a body to put them in.

**`changePassword` is the one to look at first**, and it was not in our earlier list.
It is confirmed in shipping iOS code, not just in the spec —
`TogedaTest3/Services/APIClient.swift:446`:

```swift
let response = try await client.changePassword(
    .init(query: .init(prevPassword: old, newPassword: new)))
```

The generated Swift client is faithfully doing what the spec tells it to. Every
password change from the live iOS app puts the user's old **and** new password in a
URL.

**Why this matters.** A query string is part of the URL, and URLs are written down
everywhere a request body is not: web-server and application access logs, load
balancer and proxy logs, APM traces, and any error-reporting tool that captures a
request path. TLS protects the URL in transit, but not once the request reaches a
server that logs it. The practical result is that **every sign-in from the iOS and
Android apps writes that user's password into your logs in plain text**, as does
every password reset, and every token refresh writes a refresh token — a credential
that is, by design, long-lived.

This is not a theoretical weakness. If those logs are retained, shipped to a
third-party service, or ever read by someone doing ordinary debugging, they contain
working credentials for real accounts.

**What we need:** these endpoints to accept their parameters in a JSON request body
instead. Headers already work this way on the same endpoints
(`X-Device-Check-Token`, `X-Block-Case-Id`), so the shape is not new. The top seven
rows of the table are the ones that matter; the `promoCode` and `keyName` rows are
listed for completeness and can wait.

**Scope note:** the existing ticket **B7** covers `login` and `refreshToken` only.
On this evidence it should grow to cover at least `changePassword`,
`confirmForgotPassword`, `confirmSignUp` and the two third-party sign-ins. The
first two carry *new, working* passwords and were not in B7's scope.

**What the web is doing meanwhile, and the one place it does not help.** Since
3 December the web signs in to AWS Cognito directly (`src/lib/auth/cognito.ts`,
JSON bodies) rather than through `/cognito/login`, `/cognito/refreshToken`,
`/cognito/confirmSignUp` or `/cognito/confirmForgotPassword`. So no password, reset
code or refresh token from a browser ever reaches a URL.

That workaround costs us something real: **we lose your ban checks at sign-in.** A
banned account gets a working web session and only hits the wall on its next
request. Fixing this item lets the web move back onto your endpoints and get those
checks back.

**But the web is not fully clear.** It calls exactly one of these endpoints today:

```
POST /cognito/googleSignIn?googleIdToken=<live Google identity token>
```

(`src/lib/api/services/cognito.ts:11`.) A Google ID token proves who the holder is
and is valid for about an hour, so while it sits in your access logs it is usable.
Every Google sign-in on the web writes one there right now. When web ticket 1.2
lands, `appleSignIn` will do the same with an Apple token.

Those two rows are therefore the web's own stake in this item, and the reason it is
listed first rather than filed as someone else's problem.

**How to verify a fix:** sign in from a client and change a password, then grep the
access log for the account's password. It should not be there. Repeat for a Google
sign-in and grep for `googleIdToken`.

---

## 2. Apple sign-in rejects identity tokens issued to the web

`appleSignIn` accepts identity tokens whose audience is the **iOS bundle id**. Sign
in with Apple on a website issues tokens whose audience is a **Services ID** — a
different Apple identifier, registered separately for the web.

**What we need:** `appleSignIn` to accept both — the existing iOS bundle id and the
web Services ID — when validating the token's `aud` claim. Everything else about the
flow is unchanged.

**Without it:** anyone whose Togeda account was created with Apple cannot sign in on
the web **at all**. Not a degraded experience — no route in. Apple accounts have no
password to fall back on.

**The good news, checked against Apple's own documentation:** the `sub` claim — the
user identifier you key accounts on — is scoped to the **development team**, not to
the client id. Apple states it "uses the same identifier across all of the apps in
the development team". So an account created through Apple on iOS resolves to the
same backend account when that person signs in on the web. **No duplicate accounts,
no merging, no migration.** The `aud` check really is the whole change.

**Two questions only you can answer:**

1. **Does `appleSignIn` read `real_user_status`?** That claim is present in native
   tokens but **not** in web ones. If the backend reads it, handling its absence is a
   second change inside this ticket. We cannot see the backend, so we are asking
   rather than assuming.
2. **Should the web relay the `id_token`, or exchange the authorization code
   server-side?** We recommend relaying the `id_token`, because it is identical to
   what iOS already sends and needs no new Apple credentials. Apple's documentation
   does nudge web integrations toward the server-side code exchange, so it is a fair
   choice either way — but if you prefer the exchange, we also have to generate an
   Apple private key, which we would rather know now than later.

**What we'll give you:** the exact Services ID, once it is created in the Apple
Developer account. That is on our side and is not blocking you from starting.

This is ticket **B1**. A longer write-up aimed at whoever implements it —
assuming no knowledge of the web project — exists alongside this page and can be
handed over with it.

---

## 3. Device blocking has no definition for web clients

iOS proves a device is genuine with Apple's DeviceCheck; Android uses Play
Integrity. A browser has neither, and there is no equivalent — any check a web page
can perform, anything else can imitate.

**What we need is a decision, not necessarily code.** Either:

- define what a web client should send in `X-Device-Check-Token` and how you will
  evaluate it, or
- confirm that web clients are **exempt** from device blocking while
  `deviceBlocking.enabled` is on.

We would rather be told "web is exempt" than guess.

**Without it:** the account-block screens still work — a blocked person sees their
case, reads the reason and can appeal. What we cannot do is the device-level check.
The risk is a blocked person being bounced between states with no way forward, which
is why we would like this settled before that screen ships rather than after.

This is ticket **B6**.

---

## 4. The device type has no `WEB` value

`deviceType` (on `UserDto` and `addDeviceTokenForUser`) and the `platform` query on
`/app/config` accept only `IOS` and `ANDROID`.

**What we need:** a `WEB` value added to that enum.

**Without it:** the web reports itself as `IOS`, which is what it does today. Nothing
breaks and no user notices. The cost is that your analytics and any per-platform
logic cannot tell a browser from an iPhone, and web sessions quietly inflate your iOS
numbers.

Lowest priority of the four, but the cheapest to fix.

This is ticket **B4**.

---

## Not needed yet

Three more are written down on our side for later stages. **No action now** — listed
so nothing arrives as a surprise:

- **B2 — browser websocket.** Confirm `wss://api.togeda.net/ws` accepts the browser
  `Origin` `https://app.togeda.net` (plus localhost in development) with auth in the
  STOMP CONNECT frame, as iOS sends it. Needed when web chat is built.
- **B3 — web push.** Store web-push subscriptions per user and device, and send with
  VAPID alongside APNs and FCM. Needed for web notifications.
- **B5 — Stripe Connect from the web.** `getOnboardingLink` takes only `accountId`,
  so the backend chooses the return and refresh URLs. Web onboarding needs them to
  point at `app.togeda.net/settings/wallet`.

## One more, not currently ticketed anywhere

A share link for a **person** is generated as
`https://api.togeda.net/in-app/user?id=…` — pointing at the API host rather than
`app.togeda.net`, where the app actually lives. Event and club links use the right
host; only user links are wrong.

We do not know which system generates these, which is why it is not a ticket yet. If
it is the backend, it is a one-line fix. If it is the mobile apps, it belongs to
them. Either way the link is broken for anyone who opens it in a browser.

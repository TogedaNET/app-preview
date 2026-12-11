# B1 · Accept Sign in with Apple from the web

**For:** whoever owns `CognitoController.appleSignIn` on the Togeda backend.
**Written:** 2026-12-08. **Blocks:** Sign in with Apple on `app.togeda.net`.
**Size:** small — most likely one line of configuration plus a test. Possibly nothing but a config value.

You do not need to have read anything about the Togeda web app to action this. Everything needed is below.

---

## 1. What is being built

Togeda is getting a web version at `https://app.togeda.net`. It signs people in the same way the iOS app
does and calls the same endpoints. Email/password and Google already work there. Apple does not, and this
ticket is why.

## 2. The problem, in one paragraph

`POST /cognito/appleSignIn` takes an Apple identity token (`appleIdToken`) and signs the person in. Apple
requires whoever validates that token to check its `aud` claim — "Verify that the `aud` field is the
developer's `client_id`" ([Verifying a user](https://developer.apple.com/documentation/signinwithapple/verifying-a-user)).
The `client_id` is **not the same value on the two platforms**:

| Where the person signs in | `aud` in the token |
|---|---|
| the iOS app | the app's **bundle id** (e.g. `net.togeda.TogedaTest3`) |
| a web browser | a **Services ID** — a separate identifier Apple requires for websites (e.g. `net.togeda.web`) |

So a token minted for the website will fail an `aud` check that only accepts the bundle id, and the web
sign-in returns 400/401 for everyone.

**Why it matters more than one button:** a person who created their Togeda account with Apple has no
password. Not on iOS, not anywhere. Forgot-password cannot help them — it deliberately refuses Apple
accounts and tells them to press the Apple button. So **until this ships, every Apple-only account is
completely locked out of the web app**, with no workaround.

## 3. What to change

**Accept both audiences.** Wherever the identity token's `aud` is validated, accept the iOS bundle id
**or** the web Services ID. Both are legitimate clients of the same Apple app configuration, in the same
Apple Developer team.

Please make this a **list in configuration**, not a second hardcoded constant — Android or any future
client will add a third value, and the same list should take it.

Everything else about the endpoint stays as it is: same request, same response, same block handling, same
account lookup.

The Services ID string is being created in the Apple Developer portal now; the web team will send you the
exact value. It is a plain string like `net.togeda.web`.

## 4. What you can rely on — the same person, not a new one

This is the part worth checking before you start, because it decides whether there is any account work at
all. **There is not.**

Apple scopes the user identifier (`sub`) to the **developer team**, not to the client id. Apple's own
words, from the [`id_token` reference](https://developer.apple.com/documentation/SigninwithAppleJS/AuthorizationI/id_token):

> `sub`: … This identifier:
> - Consists of a unique, stable string, and serves as the primary identifier of the user
> - **Uses the same identifier across all of the apps in the development team associated with your Apple Developer account**
> - Differs for the same user across different development teams, and can't identify a user across development teams
> - Doesn't change if the user stops using Sign in with Apple with your app and later starts using it again

The web Services ID is being created inside the same Apple Developer team as the iOS app. Therefore:

- a person who signed in with Apple on the phone gets the **same `sub`** on the web;
- your existing lookup finds their existing account;
- **no duplicate accounts, no merging logic, no migration.**

The only thing that differs between the two tokens is `aud`. That is the whole ticket.

## 5. What the web client will send

Identical to iOS — deliberately, so there is nothing new to support:

```
POST /cognito/appleSignIn?appleIdToken=<the identity token>
```

- `appleIdToken` is the `id_token` from Apple's JS popup response.
- **No other field.** No name, no email, no `sub`. The iOS app sends only this too
  (`AuthService.swift:244`), and the web deliberately matches it.
- The person's name, which Apple returns only on their very first sign-in ever, is kept by the web app and
  used to prefill the profile form. It is never sent here.

Two differences from iOS requests, neither needing work from you:

- **No device-check headers.** iOS sends `X-Device-Check-Token` and friends. A browser cannot produce
  those — that is the existing ticket B6 (define what a web client sends, or confirm the web is exempt
  while device blocking is on). It is tracked separately; please do not let it hold this one up.
- **`real_user_status` will not be in the token.** Apple: this claim "isn't present or supported for
  web-based apps" (same `id_token` reference). **Please check whether anything in `appleSignIn` reads or
  requires it** — if it does, that is the one other thing to change inside this ticket, and the web team
  cannot see the backend to check it themselves.

## 6. One decision for you

Apple offers two ways for a website to prove the sign-in, and the web team would like your call.

**(a) The web relays Apple's identity token — our proposal.** The browser gets a signed `id_token` from
Apple's popup and hands it to us; we pass it to `appleSignIn` exactly as iOS does. This is why §3 is a
one-line change. It needs **no Apple private key** and no new backend call.

**(b) The backend exchanges Apple's authorization code.** The browser hands over a short-lived `code`
instead, and the backend POSTs it to Apple's `/auth/token` endpoint to get the token itself. That needs a
Sign in with Apple private key (a `.p8` file), a signed client-secret JWT built from it, key rotation, and
a new outbound call in the sign-in path.

We recommend **(a)**: the token is Apple-signed and verified either way, so (b) buys no security here, and
it keeps the web and iOS on one code path.

In fairness, Apple's "Verifying a user" page carries a note that leans toward (b):

> To obtain the identity token from their server, web apps must validate the authorization code using the
> Generate-and-validate-tokens endpoint.

Read in context that is about a server fetching the token *itself* rather than a prohibition on the
relayed one, and relaying the `id_token` is what a great many production web clients do. But you own the
validation, so you decide. **If you want (b), say so and the web team will send the `code` instead** — the
owner then has to create a private key, which they have been told to skip for now.

## 7. Optional hardening, your call

Apple's `nonce` claim exists to stop a token being replayed. Neither iOS nor the web sends one today, and
only you can verify one, so the web team has left it out rather than send a value nobody checks. If you
would like it, say so and the web will generate a per-attempt nonce and send it alongside the token for
you to compare. **This is not required for the ticket to be done.**

## 8. How to test it

1. **Smoke test, no browser needed.** Take the Services ID string and a sample Apple identity token minted
   for it, and call `POST /cognito/appleSignIn`. Before the change it fails on `aud`; after it, it signs in.
2. **The real thing:** open `https://app.togeda.net/login` in any browser, press the Apple button, sign in
   with an Apple Account. Works on Windows and Android too — Apple just asks for the Apple Account,
   password and a two-factor code.
3. **The case that matters most — prove §4 on real data.** Take an account that was **created with Apple
   inside the iOS app**, then sign in with that same Apple Account on the web. Expected: the *existing*
   account, same user id, same profile, same events. A second, empty account appearing would mean the
   `sub` assumption is wrong, and the web team needs to know immediately.
4. **Nothing regressed on iOS:** Apple sign-in in the iOS app still works, since the bundle id is still
   accepted.
5. **A token for a wrong audience is still refused.** Mint or craft a token with some third `aud` and
   confirm it is rejected. Widening `aud` to a list must not become accepting anything.

## 9. Done when

- [ ] `appleSignIn` accepts an identity token whose `aud` is the web Services ID.
- [ ] It still accepts the iOS bundle id.
- [ ] The accepted audiences are a configuration list, not hardcoded constants.
- [ ] A token with any other `aud` is still rejected.
- [ ] Confirmed whether `real_user_status` is read, and handled if so (§5).
- [ ] An Apple account created on iOS resolves to the **same** backend account when it signs in on the web
      (§8 step 3).
- [ ] Answered §6 — token or code — and §7 if you want a nonce.
- [ ] Live on **production**. The web app's checked-in API spec is production's, and the web cannot ship
      against a dev-only change.

## 10. If this is not done

Sign in with Apple on the web cannot be built — it is not a degraded experience, it simply does not
function, and the web team will not build the button until this lands. Every person whose Togeda account
was created with Apple stays locked out of `app.togeda.net` entirely, with no password to fall back on and
no reset path, however much of the rest of the web app ships around them.

---

## Sources

Every Apple claim above, in case you want to check it:

- [Verifying a user](https://developer.apple.com/documentation/signinwithapple/verifying-a-user) — the
  `aud` check, and the note quoted in §6.
- [`id_token` reference](https://developer.apple.com/documentation/SigninwithAppleJS/AuthorizationI/id_token)
  — `aud` is the `client_id`; `sub` is team-scoped; `real_user_status` is absent on the web.
- [Configuring your environment for Sign in with Apple](https://developer.apple.com/documentation/signinwithapple/configuring-your-environment-for-sign-in-with-apple)
  — why a website needs a Services ID at all, and what the private key is for.
- [Configuring your webpage for Sign in with Apple](https://developer.apple.com/documentation/signinwithapple/configuring-your-webpage-for-sign-in-with-apple)
  — the popup response shape, and that the name comes back only on the first authorization.

Full web-side detail, if you ever want it: `ios-port/apple-sign-in/SPEC.md` in the `app-preview` repo.

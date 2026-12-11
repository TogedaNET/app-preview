# B6 · Device blocking for web clients

**For:** whoever owns `BlockCaseController` and the block wall on the Togeda backend.
**Written:** 2026-12-08. **Blocks:** nothing that is being built — see §1. **Decides:** whether ban
evasion from a browser is worth closing, and if so, how.
**Size:** the decision is small. Option (a) is "confirm and document" and costs nothing. Options (b) and
(c) are a day or two each.

You do not need to have read anything about the Togeda web app to action this. Everything needed is below.

---

## 1. Read this first: nothing is waiting on you

Togeda is getting a web version at `https://app.togeda.net`. Ticket 1.6 on the web side is being built
**now**, without this ticket, and it does not need it. A banned person on the web gets the same way out
they get on iOS: a page naming their case, the moderator's reason, an appeal box, and a status re-check.
Those use `GET /block-cases/{caseId}` and `POST /block-cases/{caseId}/appeal`, both already public and
both already live on production. **No change needed for any of that.**

This ticket is about the other half: **marking the client so a banned person cannot simply start again.**
On iOS you can, because the app proves the device. From a browser, today, you cannot.

Please do not treat this as urgent. Please do read §2 before deciding it is not worth doing.

---

## 2. The problem, in one paragraph

Your block wall answers `403` with `AuthBlockedError { errorCode, caseId }`. `errorCode` is one of two
things: `ACCOUNT_BANNED`, the account is banned, or `DEVICE_BLOCKED`, this device is marked. The second
one exists because an account ban alone is weak — a banned person signs up again with a new email and is
back. iOS closes that by sending `X-Device-Check-Token`, an opaque Apple DeviceCheck token you forward to
Apple to read and write two bits against that physical device; Android sends `X-Play-Integrity-Token` and
`X-Android-Id`. **A browser can produce none of those.** Apple's DeviceCheck and Google's Play Integrity
are app attestation APIs; there is no web equivalent, and there is no browser API that identifies a
device to a server. So every block the web can ever receive is `ACCOUNT_BANNED`, and the web is the open
door: ban someone and they can be back on `app.togeda.net` with a new account in two minutes.

That is the whole ticket. The question is what, if anything, you want a browser to send.

---

## 3. What the web client sends today

`POST /cognito/googleSignIn?googleIdToken=…` is the **only** auth endpoint the web reaches. The other
four (`signUp`, `login`, `appleSignIn`, `refreshToken`) it does not call at all: the web signs in to
Cognito directly, because `/cognito/login` and `/cognito/refreshToken` take the password and the refresh
token in the **query string**, and query strings land in access logs. (That is a separate request, B7,
and it is also not urgent.)

A consequence worth knowing, since it is the backdrop to everything here: because the web signs in at
Cognito and not through you, **your ban check does not run at web sign-in.** A banned person signs in
successfully on the web and is only stopped by their first call to one of your endpoints, which refuses
with the `403` above. Ticket 1.6 turns that refusal into the blocked page. It works, but it means a ban
on the web is enforced one call late.

On every request the web sends **no** device headers: no `X-Device-Check-Token`, no `X-Android-Id`, no
`X-Play-Integrity-Token`, no `X-Play-Integrity-Nonce`. All four are optional in the spec, so nothing
breaks. The web **does** hold the block case id in an httpOnly cookie that survives sign-out, and can
send it back as `X-Block-Case-Id` on `googleSignIn` if you want it (it is declared and optional there);
say the word and that goes in.

---

## 4. The options

### (a) Confirm the web is exempt — the default, and fine

Say in writing that a request with no device headers is accepted, that web clients are enforced by
account ban alone, and that `DEVICE_BLOCKED` is never sent to them. Then nothing changes anywhere, and
the web team stops wondering.

**What it costs:** nothing. **What it leaves open:** a banned person makes a new account on the web.
Note that this is *already* true today and has been since the web launched its sign-in, so (a) is not a
regression — it is naming the status quo.

**One thing to check if you pick this.** Does anything in the block wall, or in `submitDeviceCheckToken`,
behave differently when **no** device header arrives — reject, log an error, or skip a code path that
matters? The web team cannot see the backend. If a missing header is already a no-op, (a) is genuinely
free.

### (b) A server-set client id — the proportionate middle

The backend sets a long-lived, opaque, httpOnly, `Secure`, `SameSite=Lax` cookie (a random UUID, say
`togeda_cid`) on first contact, and treats it the way it treats a device id: when an account is banned,
mark that client id; when a request arrives carrying a marked one, refuse with `DEVICE_BLOCKED` and the
same case id.

**What it buys:** a banned person who signs up again in the same browser is stopped. **What it does not
buy:** anything against someone who clears cookies or opens a private window. That is a real limit and
worth being honest about — it is a speed bump, not attestation.

**Whether a speed bump is worth it is your call, and it is a fair question.** The argument for: most ban
evasion is casual, and a cookie stops casual. The argument against: it is work, it adds a per-client
record to keep, and it may give a false sense of enforcement in dashboards.

If you do it, two asks from the web side:
- Set it from the backend, not the web app. The web app never invents an identifier for a person — that
  is a standing rule on this codebase, and the backend is the only side that can make it meaningful.
- Keep using `DEVICE_BLOCKED` and an existing `caseId`, so no web code changes at all. The web already
  treats `DEVICE_BLOCKED` exactly like `ACCOUNT_BANNED` and shows the blocked page either way; and it
  treats an *unrecognised* `errorCode` as a block too, so even a brand-new code would be handled.

### (c) Real browser attestation — probably not worth it

There are two things that exist: the W3C Web Authentication API with a device-bound credential, and the
Private State Tokens / Web Environment Integrity family. The first needs the person to deliberately
register a passkey and is therefore useless for marking someone who does not want to be marked. The
second is not broadly available and is not designed for this. **The web team's view: there is no web
DeviceCheck, and pretending otherwise would buy complexity and no enforcement.** Included only so the
option is on the record as considered.

---

## 5. Recommendation

**(a) now, (b) if and when ban evasion from the web is actually observed.**

(a) costs nothing and closes the open question. (b) is the only option that buys anything real, and it
buys a speed bump — which is worth having once you can see it is needed, and hard to justify before.
(c) is not viable.

---

## 6. The one thing that matters more than this ticket

If you only do one thing for the web's ban handling, do **B7**, not this.

Because the web signs in at Cognito directly, your ban check never runs at sign-in. A banned person
reaches a signed-in web session and is ejected by their first API call. The web handles it cleanly, but a
banned account getting a valid session at all is the kind of thing that will surprise someone later.
B7 asks for `/cognito/login` and `/cognito/refreshToken` to take the password and refresh token in a POST
body instead of the query string, so the web can sign in through you and be ban-checked at the door, the
way iOS is. That is a bigger win than marking browsers, and it is a smaller change than (b).

---

## 7. Done when

Pick one:

- [ ] **(a)** Written confirmation that web clients send no device headers, are enforced by account ban
      alone, and never receive `DEVICE_BLOCKED` — plus the §4(a) check that a missing header is a no-op.
- [ ] **(b)** A backend-set opaque client-id cookie, marked when an account is banned, refused with
      `DEVICE_BLOCKED` + an existing `caseId`, live on **production** (the web's checked-in API spec is
      production's and it cannot ship against a dev-only change). No web-side change required.
- [ ] Either way: say whether you want `X-Block-Case-Id` on `googleSignIn` from the web (§3).

---

## 8. If none of this is done

Nothing breaks and nothing is blocked. The web's blocked page ships and works. Togeda simply has no
device-level ban enforcement on the web, and a banned person can make a new account there. The web team
will stop raising it.

---

## Sources

- `openapi.yaml` (production): `AuthBlockedError`, `ApiError.errorCode` / `caseId`,
  `/block-cases/{caseId}`, `/block-cases/{caseId}/appeal`, `/block-cases/device-check` and its four
  optional headers, and `X-Block-Case-Id` on the five `/cognito/*` auth endpoints.
- iOS: `TogedaTest3/Managers/DeviceCheckManager.swift` (the token and the `/app/config` switch),
  `Services/AuthService.swift:92–139` (the headers and `submitDeviceCheck`),
  `App/ViewModel/ContentViewModel.swift:100–103` (when it is sent).
- Web side, if you ever want it: `ios-port/account-block/SPEC.md` in the `app-preview` repo, § "What B6
  blocks, and what it does not".

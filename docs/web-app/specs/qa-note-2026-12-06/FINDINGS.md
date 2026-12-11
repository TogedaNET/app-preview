# Deep QA pass — `feature/web-app` @ `fb71d01`

Date: 2026-12-06. Local checkout, Node 24, `npm run check` + `npm run build` green before testing.

**Test environment:** no owner `.env`, so Cognito and `BACKEND_URL` held placeholder values
(`BACKEND_URL=https://api.togeda.net`, placeholder Cognito client). Everything behind the service
account therefore fails at the token call. Nothing was fixed; this is observation only.

Servers used: `npm run dev` on :3000 and a production build (`npm start`) on :3100. Findings were
confirmed on the production build unless stated otherwise.

---

## Blocking

### B1. Sign-in and registration are dead when `NEXT_PUBLIC_GOOGLE_CLIENT_ID` is unset

- `src/features/auth/components/GoogleProvider.tsx:11` deliberately renders children **without**
  `GoogleOAuthProvider` when the var is empty.
- `src/features/auth/components/AuthModal.tsx:70` calls `useGoogleLogin()` unconditionally. The hook
  throws without a provider above it.

Clicking **Login** or **Register** throws
`Google OAuth components must be used within GoogleOAuthProvider` and the whole page falls into the
`We hit a snag` error boundary. Not just the Google button — all e-mail sign-in and registration.

Confirmed in `npm run dev` **and** in a production build. This is exactly the state a new developer
is in on first run, before the owner hands over Google credentials (START-HERE §1).

---

## Security

### S1. Rate limiting is defeated by rotating `X-Forwarded-For`

`src/lib/http/rate-limit.ts` — `clientIp()` takes the **first** `x-forwarded-for` entry, which is
client-supplied. Measured against `/api/auth/login` (limit 5/min):

| Request | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| Same `X-Forwarded-For` | 400 | 400 | 400 | 400 | 400 | **429** | **429** | **429** |
| Rotating `X-Forwarded-For` | 400 | 400 | 400 | 400 | 400 | 400 | 400 | 400 |

(400 = the attempt reached Cognito.) Brute-force protection on login, register, verify, resend and
the middleware's session refresh is bypassable with one header. With a proxy that *appends* to XFF,
the real client is the **last** entry, not the first.

### S2. The same key collapses to one global bucket when `X-Forwarded-For` is absent

With no XFF header at all, `clientIp()` returns the literal `"unknown"`, so **every visitor shares
one bucket**. On a platform that doesn't set XFF (or sets a different header), `/api/auth/login`
becomes a site-wide limit of 5 sign-ins per minute, and the middleware's refresh limit of 10/min is
shared by everyone — users would appear randomly signed out. Verified locally: 5 requests with no
XFF, then 429.

S1 and S2 are the same root cause: the client IP is taken from an unvalidated header.

### S3. The CSRF check trusts a client-supplied `X-Forwarded-Host`

`src/lib/http/csrf.ts:26` compares the `Origin` host against `x-forwarded-host` before falling back
to `Host`. Both come from the request.

| Request | Result |
|---|---|
| `Origin: https://evil.example` | **403** (blocked) |
| `Origin: https://evil.example` + `X-Forwarded-Host: evil.example` | **401** (CSRF check passed) |
| `Origin: null` | 403 |
| `Sec-Fetch-Site: cross-site`, no Origin | 403 |
| Same host, different port | 403 |

**Impact is limited** — session cookies are `SameSite=Lax`, so a cross-site POST carries no cookies,
and Lax is the real defence. But the layer is defeated if the hosting proxy doesn't strip
client-supplied `X-Forwarded-Host`.

### S4. Raw AWS Cognito error text reaches the user

`src/app/api/auth/login/route.ts:21` forwards `err.message` verbatim for every code except
`NotAuthorizedException`. Same pattern in `register/route.ts:17`, `verify/route.ts:11`,
`resend/route.ts:17`. Reproduced on the production build:

```
{"error":"User pool client placeholder-client-id does not exist.","code":"ResourceNotFoundException"}
```

It leaks infrastructure detail into the UI and contradicts the route's own `forwardMessage: false`.
There is also a user-enumeration risk: if the pool doesn't have *prevent user existence errors*
enabled, `UserNotFoundException` forwards "User does not exist." — which is precisely what the
`NotAuthorizedException` mapping exists to avoid. The modal branches on `code`, so the code can
stay; only the message needs an allowlist with a generic fallback.

### S5. The `id` param schema accepts anything

`src/lib/validation/params.ts:6` — `z.string().min(1).max(100)`, no character restriction. Three
different notions of a valid id exist, and the one guarding real backend calls is the loosest:

| Place | Shape |
|---|---|
| `next.config.js` `ID` | `[A-Za-z0-9_-]{1,100}` |
| `legacyRedirect` `LEGACY_ID` | `^[A-Za-z0-9_-]{1,100}$` |
| `lib/validation/params.ts` `id` | any string, 1–100 chars |

So `/event/<script>`, `/event/../../x`, `/event/a b` all pass the "not found with no backend call"
guard in `page.tsx:51` and trigger real backend reads (`getPostById`, participants, club — up to 3
calls). Page routes have no rate limit, so junk ids are an amplification path.

**Not** a traversal risk: openapi-fetch percent-encodes path params (verified —
`../../admin/secret` → `..%2F..%2Fadmin%2Fsecret`).

### S6. WebP uploads are allowed by type but rejected by the magic-byte check

`src/app/api/uploads/presign/route.ts` — `ALLOWED_TYPES` (line 9) includes `image/webp`, but
`MAGIC_BYTES` (lines 11–14) only covers JPEG and PNG. A real WebP starts with `RIFF`
(`52 49 46 46`), matches neither, and is refused with "File content does not match type".
Verified by header comparison: jpeg ✓, png ✓, webp ✗, gif ✗.

Either the type list promises something that can never work, or the magic list is incomplete.

### S7. The magic-byte check doesn't compare against the *claimed* type

Same file, line 39. The comment says "Verify magic bytes match claimed content type", but the code
asks only "is this *any* of jpeg/png". A PNG sent as `Content-Type: image/jpeg` passes, then gets a
`.jpeg` key and a hardcoded `Content-Type: image/jpeg` on the S3 PUT (lines 44, 57). Mislabelled
object, mostly harmless, but not what the comment claims.

---

## Accessibility

### A1. The sign-in modal is not an accessible dialog

`AuthModal` builds its own portal (`AuthModal.tsx:1116`, `:1166`) instead of the repo's own `Sheet`
/ `SheetFrame` primitive, which already provides everything below.

Measured on the production build with the modal open and `document.hasFocus() === true` throughout:

| Check | `Sheet` (`src/components/ui/Sheet.tsx`) | `AuthModal` |
|---|---|---|
| `role="dialog"` | yes (line 164) | **none** |
| `aria-modal="true"` | yes (line 165) | **none** |
| Focus moved in on open | yes (lines 115–126) | **no** — stays on the Login button |
| Focus trap | yes (lines 134–150) | **no** |
| Body scroll lock | yes (lines 13–21) | **no** — `overflow: visible` |
| Escape closes | yes | yes (`AuthModal.tsx:147–151`) |
| Focus restored on close | yes (line 101) | not observed |

Keyboard walk with the modal open — real `Tab` key presses:

| Tab presses | Focus lands on | Inside modal? |
|---|---|---|
| 0 (on open) | "Login" button | no |
| 1 | "Register" | no |
| 5 | "Privacy Policy" | no |
| 8 | password field | **yes** |

A keyboard user tabs through ~7 invisible, scrim-covered controls before reaching the sign-in form.

### A2. `AuthModal` error messages have no `role="alert"`

Lines 606, 664, 784, 1039, 1089 render `{error && <p className="...">{error}</p>}` — a plain `<p>`.
Nothing is announced when validation or sign-in fails.

This is **not** a project-wide gap. The rest of the codebase uses the right roles consistently:
`ClubActions.tsx:92`, `ManagerView.tsx:134,208`, `TicketCheckoutPage.tsx:79` all use `role="alert"`;
`SimplePages`, `JoinPages`, `ManagePages`, `Spinner`, `ServerError`, `OfflineGate` all use
`role="status"` or `role="alert"`. CLAUDE.md § Design requires "`aria-live` for async results".

`AuthModal` is the single outlier, in both A1 and A2.

---

## Correctness / polish

### C1. Every 404 is client-rendered

`/nonexistent`, `/settings/deeper`, and `/event/<over-100-chars>` all return the Next error shell:

```
<html id="__next_error__">   ← no <main>, no <h1>, no "Skip to content"
```

The copy ("Oops, page not found") is only in the streamed RSC payload. A normal page such as
`/settings` has real markup plus the skip link in the server HTML. Consequences: a blank 404
without JS, no landmark or heading in the initial document, and the shell's skip link missing.

`src/app/(main)/[...missing]/page.tsx:3` says "its 404 renders inside the shell, not bare" — it does
render inside the shell once JS runs, so this is about the server response, not the final paint.

### C2. Every page has the same `<title>Togeda</title>`

`/settings`, `/search`, `/map`, `/messages`, `/notifications`, `/profile`, `/create/event`,
`/create/club` and the 404 all share one title. Tabs, bookmarks and history are indistinguishable.
Event and club pages have proper `generateMetadata`; the shell pages have no title at all and no
template on the root layout.

### C3. `AuthModal.tsx` is 1181 lines

CLAUDE.md § Code: "A component over about 250 lines, or one that does two jobs, gets split."
It is 4.7× that and holds login, register, verification, profile setup, photo cropping and city
search. Next largest in the repo is `Sheet.tsx` at 340. Also the root cause of A1 — it re-implements
the sheet shell it should be reusing.

| File | Lines |
|---|---|
| `features/auth/components/AuthModal.tsx` | **1181** |
| `components/ui/Sheet.tsx` | 340 |
| `features/event-join/components/parts.tsx` | 279 |
| `features/event-join/components/EventJoinProvider.tsx` | 275 |
| `features/club-membership/components/CheckoutStep.tsx` | 271 |

### C4. `isValidName` rejects hyphens, apostrophes and short names

`src/features/auth/logic/validation.ts:22-29` — `/^[\p{L}\s]+$/u` plus a 3-character minimum:

| Name | Accepted |
|---|---|
| `Anne-Marie` | **no** (hyphen) |
| `O'Brien` | **no** (apostrophe) |
| `李` | **no** (under 3 chars) |
| `Jo` | **no** (under 3 chars) |
| `Иван`, `José`, `Jean Luc` | yes |

Worth checking against the Swift source before changing anything — CLAUDE.md says behaviour is
iOS's, so this may be a faithful port. If iOS has the same rule, it's an iOS bug worth raising
there rather than diverging on the web.

### C5. The date rules are only safe in combination

`hasAge18()` and `validAge()` return `true` for impossible dates on their own:

| day/month/year | `validDate` | `hasAge18` | `validAge` |
|---|---|---|---|
| `31/2/2000` | false | **true** | true |
| `1/13/2000` | false | **true** | true |
| `0/1/2000` | false | **true** | true |
| `1/1/99` | false | **true** | false |

Not a live bug — `AuthModal.tsx:359-365` chains `validDate` → `validAge` → `hasAge18` in the right
order. Noted only because the helpers are exported and the next caller may not chain them.

### C6. Password checklist shows "No spaces" satisfied on an empty field

`passwordChecks("")` returns `noSpace: true`, so the register screen shows one rule already green
before anything is typed. Cosmetic.

---

## Verified working

Checked and correct — worth not re-testing.

**Build and tests**
- `npm run check`: 419 tests across 52 files, all pass. `npm run build` clean.
- Only the pre-existing warnings START-HERE already names (`mapSrc`, `mapSrcBlurred`, `ReactNode`, `<img>`).
- No hydration errors or console errors in `npm run dev` across `/`, `/settings`, `/search`, 404.

**Security controls that do hold**
- `frame-ancestors 'none'` is enforced — pages cannot be framed at all (an iframe probe returned a
  null `contentDocument`). Clickjacking protection works.
- CSRF blocks an evil `Origin`, `Origin: null`, `Sec-Fetch-Site: cross-site`, and a same-host
  different-port origin.
- Rate limits do fire (5/min on login) when the IP key is stable.
- `Cache-Control: private, no-store` on every `/api` answer.
- 405 on wrong methods; 400 with typed messages on malformed JSON, wrong types and bad e-mail.
- zod strips unknown keys (no `.passthrough()` anywhere) — no mass assignment.
- Path params are percent-encoded — no traversal into the backend.
- Session cookies: `httpOnly`, `SameSite=Lax`, `Secure` + `__Host-` prefix in production, deleted
  with the attributes they were set with, legacy `togeda_refresh` cleared.
- JWT verification checks signature (RS256 only), issuer, `token_use`, `client_id`, `sub`,
  `username` and `exp`. ID tokens and other app clients are refused.
- Refresh: concurrent calls deduped for 10 s, the new token must match the cookie's username,
  refused vs failed distinguished correctly.
- Upload route: bucket allowlist (`togeda-profile-photos` only), key regex, `..` blocked, 10 MB cap,
  presigned URL checked to point at the expected bucket.

**Routing and links**
- Legacy `/event?id=` and `/club?id=` → 308 to the path URL, query preserved, old `id` dropped.
  Edge cases correct: empty id → 404, `../x` → 404, `?ID=` → 404, over-100-char id → 404,
  duplicate `id` takes the first.
- Share rewrites render in place: `/in-app/event?id=`, `/in-app/club?id=`,
  `/in-app/club/:id/tiers/:tier/subscribe`, `/in-app/club/:id/tiers/:tier/accept-price-change`.
- `/.well-known/apple-app-site-association` proxies to `api.togeda.net`.
- `robots.txt` and `sitemap.xml` correct and pointing at `app.togeda.net`.

**Shell and states**
- Skip link works with a real `Tab`: becomes visible at 16,16 with a focus ring, target `#main`
  exists. (A JS-only `.focus()` test is misleading here — `:focus` doesn't match unless
  `document.hasFocus()`.)
- "Get the app" banner closes and sets `togeda_app_banner_hidden=1`; it stays closed.
- Offline cover appears on the `offline` event ("No Internet Connection") and clears on `online`.
- No horizontal overflow at 390×844, 768×1024 or 1280×800 on any page tested.
- Focus-visible rings present on every interactive element checked.
- Manifest, `theme-color`, `color-scheme: dark`, `viewport-fit=cover` all set.
- Password rules enforce correctly: too short, no uppercase, no special, contains space all refused
  with "Password does not meet requirements."; mismatch gives "Passwords do not match."

---

## Not tested — needs the owner's `.env`

Everything behind the service account or a real Cognito pool:

- event and club pages with real data, link previews, `generateMetadata`
- both join sheets, tier lists, price-change and the club membership flow
- Stripe checkout, single-ticket and multi-ticket, seat holds, payment returns
- registration past step 1 (verification code, profile setup, photo crop, city autocomplete)
- the signed-in shell: bottom tab bar, the rail at 768, the sidebar at 1024, Log out
- session refresh against a live pool, and the `SESSION_REFRESH_WINDOW_SECONDS` QA path
- the `readFresh` / dev-double-mount trap on the club tiers sheet

START-HERE §1 lists what to ask the owner for: test backend address, two test accounts, Stripe test
keys (`pk_test_…`), the Google client ID with this localhost port registered, and a Maps key whose
referrers include the port in use.

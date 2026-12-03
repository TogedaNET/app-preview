# `src/lib/auth`

`server-only`. The cookie session (ARCHITECTURE §4):

- `cookies.ts`: the `togeda_at`/`togeda_rt`/`togeda_uid` names and attributes (`__Host-` and Secure in production), set and cleared alike.
- `session.ts`: `getSession()` (cached per request), `readSession()`, `openSession()` for the sign-in routes, `toSessionUser()`.
- `refresh.ts`: when and how the middleware refreshes (shape checks, one Cognito call per refresh token in flight).
- `verify-jwt.ts`: the access-token check (RS256, issuer, `exp`, `token_use`, `client_id`).
- `cognito.ts`: the Cognito calls (plain fetch), `CognitoError`.

The backend clients built from the session (`userApi`, `serverApi`) are in `src/lib/api/index.ts`.

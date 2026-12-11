# API map

- iOS: `b22554b` on `main`; scanned 7 Swift file(s), 9 distinct call(s)
- Web spec: `openapi/openapi.yaml` (differs from the iOS spec)
- Prod spec (https://api.togeda.net/v3/api-docs.yaml): downloaded 2026-12-07 16:12

| iOS call | operationId | Method and path | Web spec | Prod | Web service | `.<operationId>(` in src/app |
|---|---|---|---|---|---|---|
| `AuthService.appleSignIn` (1×) | `appleSignIn` | `POST /cognito/appleSignIn` | yes | yes | — | — |
| `AuthService.confirmForgotPassword` (1×) | `confirmForgotPassword` | `POST /cognito/confirmForgotPassword` | yes | yes | — | — |
| `AuthService.confirmSignUp` (1×) | `confirmSignUp` | `POST /cognito/confirmSignUp` | yes | yes | — | — |
| `AuthService.forgotPassword` (1×) | `forgotPassword` | `POST /cognito/forgotPassword` | yes | yes | — | — |
| `AuthService.isUserRegisteredFromThirdParty` (1×) | `isUserRegisteredFromThirdParty` | `POST /cognito/isUserRegisteredFromThirdParty` | yes | yes | — | — |
| `AuthService.login` (2×) | `login` | `POST /cognito/login` | yes | yes | — | — |
| `AuthService.resendEmailConfirmationCode` (2×) | `resendEmailConfirmationCode` | `POST /cognito/resendEmailConfirmationCode` | yes | yes | — | — |
| `AuthService.signUp` (1×) | `signUp` | `POST /cognito/signUp` | yes | yes | — | — |
| `AuthService.userExistsWithEmail` (1×) | `userExistsWithEmail` | `GET /cognito/userExistsWithEmail` | yes | yes | — | — |

## Schemas these operations use that differ on prod

None: every schema they send or receive matches prod.

## Next steps

- Not wrapped yet (9): `appleSignIn` → `src/lib/api/services/cognito.ts`; `confirmForgotPassword` → `src/lib/api/services/cognito.ts`; `confirmSignUp` → `src/lib/api/services/cognito.ts`; `forgotPassword` → `src/lib/api/services/cognito.ts`; `isUserRegisteredFromThirdParty` → `src/lib/api/services/cognito.ts`; `login` → `src/lib/api/services/cognito.ts`; `resendEmailConfirmationCode` → `src/lib/api/services/cognito.ts`; `signUp` → `src/lib/api/services/cognito.ts`; `userExistsWithEmail` → `src/lib/api/services/cognito.ts`

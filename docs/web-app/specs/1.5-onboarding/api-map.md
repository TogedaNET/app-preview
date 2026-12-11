# API map

- iOS: `b22554b` on `main`; scanned 6 Swift file(s), 12 distinct call(s)
- Web spec: `openapi/openapi.yaml` (differs from the iOS spec)
- Prod spec (https://api.togeda.net/v3/api-docs.yaml): downloaded 2026-12-08 15:30

| iOS call | operationId | Method and path | Web spec | Prod | Web service | `.<operationId>(` in src/app |
|---|---|---|---|---|---|---|
| `APIClient.addUserInfo` (1×) | `addBasicInfo` | `POST /users/addBasicInfo` | yes | yes | `users.ts` | `src/app/api/users/me/profile/route.ts` |
| `APIClient.generatePresignedPutUrl` (1×) | `generatePresignedPutUrl` | `GET /users/generatePresignedPutUrl` | yes | yes | `users.ts` | `src/app/api/uploads/presign/route.ts` |
| `APIClient.hasBasicInfo` (3×) | `hasBasicInfo` | `GET /users/hasBasicInfo` | yes | yes | — | — |
| `APIClient.removeDiviceToken` (2×) | `removeDeviceTokenForUser` | `DELETE /notifications/remove-device-token` | yes | yes | — | — |
| `AuthService.fetchBlockCase` (1×) | `fetchBlockCase` | `GET /block-cases/{caseId}` | yes | yes | — | — |
| `AuthService.refreshToken` (1×) | `refreshToken` | `POST /cognito/refreshToken` | yes | yes | — | — |
| `AuthService.submitDeviceCheck` (1×) | `submitDeviceCheckToken` | `POST /block-cases/device-check` | yes | yes | — | — |

## Schemas these operations use that differ on prod

None: every schema they send or receive matches prod.

Helpers without a backend call (not operations): `APIClient.retryWithExponentialDelay`, `AuthService.clearSession`, `AuthService.getAccessToken`, `AuthService.refreshConfig`, `AuthService.version`. If one wraps other wrappers, read it by hand.

## Next steps

- Not wrapped yet (5): `fetchBlockCase` → new service file for tag `block-case-controller`; `hasBasicInfo` → `src/lib/api/services/users.ts`; `refreshToken` → `src/lib/api/services/cognito.ts`; `removeDeviceTokenForUser` → new service file for tag `notification-controller`; `submitDeviceCheckToken` → new service file for tag `block-case-controller`

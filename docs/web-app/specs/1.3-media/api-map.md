# API map

- iOS: `b22554b` on `main`; scanned 3 Swift file(s), 1 distinct call(s)
- Web spec: `openapi/openapi.yaml` (differs from the iOS spec)
- Prod spec (https://api.togeda.net/v3/api-docs.yaml): downloaded 2026-12-07 15:44

| iOS call | operationId | Method and path | Web spec | Prod | Web service | `.<operationId>(` in src/app |
|---|---|---|---|---|---|---|
| `APIClient.generatePresignedPutUrl` (2×) | `generatePresignedPutUrl` | `GET /users/generatePresignedPutUrl` | yes | yes | `users.ts` | `src/app/api/uploads/presign/route.ts` |

## Schemas these operations use that differ on prod

None: every schema they send or receive matches prod.

## Next steps

- Every operation is in the web spec and already wrapped, and all are on prod.

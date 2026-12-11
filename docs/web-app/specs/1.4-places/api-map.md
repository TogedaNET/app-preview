# API map

- iOS: `b22554b` on `main`; scanned 6 Swift file(s), 2 distinct call(s)
- Web spec: `openapi/openapi.yaml` (differs from the iOS spec)
- Prod spec (https://api.togeda.net/v3/api-docs.yaml): downloaded 2026-12-07 16:11

| iOS call | operationId | Method and path | Web spec | Prod | Web service | `.<operationId>(` in src/app |
|---|---|---|---|---|---|---|
| `APIClient.getMapEvents` (1×) | `findPostsInVisibleRegion` | `GET /posts/search/map` | yes | yes | — | — |
| `APIClient.searchEvent` (1×) | `searchPosts` | `GET /posts/search` | yes | yes | — | — |

## Schemas these operations use that differ on prod

None: every schema they send or receive matches prod.

## Next steps

- Not wrapped yet (2): `findPostsInVisibleRegion` → `src/lib/api/services/posts.ts`; `searchPosts` → `src/lib/api/services/posts.ts`

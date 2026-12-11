# API map

- iOS: `b22554b` on `main`; scanned 8 Swift file(s), 11 distinct call(s)
- Web spec: `openapi/openapi.yaml` (differs from the iOS spec)
- Prod spec (https://api.togeda.net/v3/api-docs.yaml): downloaded 2026-12-08 16:55

| iOS call | operationId | Method and path | Web spec | Prod | Web service | `.<operationId>(` in src/app |
|---|---|---|---|---|---|---|
| `APIClient.getBadgeSupply` (1×) | `getBadgeSupply` | `GET /users/badges/supply` | yes | yes | — | — |
| `APIClient.getBadgeTasks` (1×) | `getBadgeTasks` | `GET /users/badge-tasks` | yes | yes | — | — |
| `APIClient.getBadges` (1×) | `getBadges` | `GET /users/{userId}/badges` | yes | yes | — | — |
| `APIClient.getFriendList` (2×) | `getFriends` | `GET /users/friends/{userId}` | yes | yes | — | — |
| `APIClient.getFriendRequests` (1×) | `getAllFriendRequestsForUser` | `GET /users/friendRequests` | yes | yes | — | — |
| `APIClient.getUserClubs` (2×) | `getUserClubs` | `GET /users/{userId}/clubs` | yes | yes | — | — |
| `APIClient.getUserEvents` (2×) | `getUserPosts` | `GET /users/{userId}/posts` | yes | yes | — | — |
| `APIClient.getUserLikesList` (1×) | `receivedRatingsForParticipatedEvents` | `GET /users/{userId}/receivedRatingsForParticipatedEvents` | yes | yes | — | — |
| `APIClient.getUserMutualsList` (2×) | `getMutualFriendsWithUser` | `GET /users/mutualFriends/user/{userId}` | yes | yes | — | — |
| `APIClient.getUserNoShows` (1×) | `getUserNoShows` | `GET /users/{userId}/no-shows` | yes | yes | — | — |
| `APIClient.searchFriendList` (1×) | `searchFriends` | `GET /users/search-friends` | yes | yes | — | — |

## Schemas these operations use that differ on prod

None: every schema they send or receive matches prod.

## Next steps

- Not wrapped yet (11): `getAllFriendRequestsForUser` → `src/lib/api/services/users.ts`; `getBadgeSupply` → `src/lib/api/services/users.ts`; `getBadgeTasks` → `src/lib/api/services/users.ts`; `getBadges` → `src/lib/api/services/users.ts`; `getFriends` → `src/lib/api/services/users.ts`; `getMutualFriendsWithUser` → `src/lib/api/services/users.ts`; `getUserClubs` → `src/lib/api/services/users.ts`; `getUserNoShows` → `src/lib/api/services/users.ts`; `getUserPosts` → `src/lib/api/services/users.ts`; `receivedRatingsForParticipatedEvents` → `src/lib/api/services/users.ts`; `searchFriends` → `src/lib/api/services/users.ts`

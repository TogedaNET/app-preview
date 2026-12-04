# `src/lib/session`

The signed-in person, on the client: `SessionProvider.tsx` (`SessionProvider`, `useSession`). It sits in `lib/` so the app shell, shared components and every feature can read it.

- It holds who is signed in (`{ id }`, the Cognito username), never a token: the session is in httpOnly cookies (`src/lib/auth/`, ARCHITECTURE §4).
- The root layout seeds it from the server, so the first paint already shows the right person.
- After that, only `signedIn(user)` (a sign-in route answered), `signOut()` and a 401 from any route (`SESSION_ENDED_EVENT`) change it.
- `key` changes on every sign-in and sign-out: `QueryProvider` (`src/lib/query/`) empties the tab's cache on it.
- It deletes the retired pre-0.2 localStorage keys on load.

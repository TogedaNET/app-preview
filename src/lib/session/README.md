# `src/lib/session`

The signed-in person, on the client: `AuthContext.tsx` (`AuthProvider`, `useAuth`). It sits in `lib/` so the app shell, shared components and every feature can read it. Ticket 0.2 replaces it with a cookie-backed `SessionProvider`/`useSession` that holds no token.

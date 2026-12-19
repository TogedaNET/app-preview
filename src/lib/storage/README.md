# `src/lib/storage`

Safe `localStorage`: try/catch on every access, zod validation on read, one key prefix, cleared on sign-out. Only harmless per-viewer preferences.

- `local.ts` — `readStored` (zod, and a value it refuses is deleted), `writeStored`, `removeStored`,
  `clearStored` (everything under the `togeda.` prefix), and `STORAGE_KEYS`, where every key is
  named. `SessionProvider` calls `clearStored()` the moment a session ends, so nothing one person
  chose is left for the next.
- A new preference adds its key to `STORAGE_KEYS` and its own schema next to the feature that owns
  it (ticket 2.2's feed location is in `features/feed/logic/feed-location.ts`).

Never a token (they are httpOnly cookies since 0.2), never personal data — a position, an email, a
name. The feeds' city is a public place; the position the person is at is not, and is never stored.

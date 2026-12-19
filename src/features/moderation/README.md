# `moderation`

Banned lists with unban for events and clubs, and the removed notice.

- **Pages:** `/event/[eventId]/bans`, `/club/[clubId]/bans`
- **Routes:** `GET`/`DELETE` under `/api/events/[eventId]/bans` and `/api/clubs/[clubId]/bans`
- **iOS:** `Core/Bans/*` (`BannedUsersView`, `BannedUsersViewModel`, `UserBannedTab`, `RemovedNotice`)
- **Tickets:** 3.4 (`docs/web-app/ROADMAP.md`); 4.2 links the club list from `/club/[id]/members`
- **Shared building blocks it owns:** `BannedList`, `RemovedNotice`

Here today:

- **`BannedList`** — `{ scope, id }`: the "N banned" count, a row per person with when they were
  banned and an Unban button, over `components/lists`' `PeopleList` and `PersonRow`.
- **`RemovedNotice`** — `{ message }`: the card shown in place of Join to someone a host or an admin
  removed and banned. The club page uses it; the event page's own caption is 3.2's file.
- **`hooks/useBannedPeople`** — the paged list, unbanning (several rows at once, iOS's re-paging
  after one succeeds), and `refreshBans`, which a Remove-and-Ban calls.
- **`logic/banned-list`** — who may manage bans, both labels, the entry row's wording and the cache
  edit after an unban. Pure, tested.
- **`server/bans`** — the one gate both routes and both pages use: a host or co-host of the event, an
  admin of the club. Anything else is answered as **not found**, never 403.

Removing and banning itself lives where the person is listed: the event's participants screen
(`features/events`, ticket 3.3) and, from 4.2, the club's members screen.

**It must not import `features/events`.** That slice reads this one for its banned entry row, and
`src/test/architecture.test.ts` fails on a cycle between two slices. The routes may import both,
because `src/app/` sits above every slice.

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

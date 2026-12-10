# `feed`

Home: the Events, Clubs and Friends feeds, event and club cards, feed location (city) and filters.

- **Routes:** `/` (signed in)
- **iOS:** `Core/Home/View/HomeView.swift`, `EventsFeedView`, `ClubsFeedView`, `FriendsFeedView`, `PostCell`, `ClubCell`, `Components/AllInOneFilter/*`, `Components/FeedLocation/*`, `Managers/PostsViewModel.swift`, `ClubsViewModel.swift`, `ActivityViewModel.swift`
- **iOS tests to port:** `FeedSortTests`, `FeedFilterStoreTests`, `FeedLocationStoreTests`
- **Tickets:** 2.1, 2.2, 2.3 (`docs/web-app/ROADMAP.md`)
- **Shared building blocks it owns:** `EventCard`, `ClubCard` (full and compact variants)
- **Code (from 1.7):** `components/EventCard.tsx`, `components/ClubCard.tsx` and the frame they
  share, `components/parts.tsx`. Both are the compact photo card (iOS `EventComponent` and
  `GroupComponent`), 2:3 and as wide as the strip or grid cell they sit in, and both read the narrow
  `EventCardData` / `ClubCardData` of `src/lib/app-api/types/users.ts`, which a whole `PostResponseDto`
  or `ClubDto` satisfies. The profile's strips use them; 2.1 and 2.2 add the full variant.

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

# `src/components/layout`

The app shell (ticket 0.7, ARCHITECTURE §8). The `(main)` layout renders `AppShell`; `(focus)` and `(auth)` pages have no shell.

- `AppShell`: signed in, `BottomTabBar` below 768 px (hidden in a chat room) and `SideNav` from 768 px; signed out, the welcome page alone at `/` and `SignedOutBar` elsewhere; `GetTheAppBanner` on phones. It sets `--tab-bar-height` (`0px` from 768 px and where the bar hides): a page's own fixed bottom bar sits at `bottom-(--tab-bar-height)`.
- `SideNav`: a 72 px icon rail that widens into the 244 px labelled sidebar at 1024 px; Settings at the bottom.
- `TopBar` (+ `TopBarLink`): a page's sticky bar: `title`, `back` or `close` (a fallback href), `leading`, `actions`; `titleAs="p"` when the page has its own `h1`. `HomeTopBar` is Home's variant.
- `BackButton`: history back after an in-site navigation, else the fallback; `NavigationTracker` (root layout) counts the navigations.
- `PageContainer`: the content column, `reading` (`max-w-2xl`) or `wide` (`max-w-300`).
- `ShellCounts`: the badges' unread counts, 0 until 6.2 and 7.1 provide them. `NavBadge`, `NavIcon` (the avatar on Profile, `CreateIcon`).
- `nav.ts` (+ test): the destinations, the tab-bar and side-nav lists, the Create menu items, and the rules (`isActive`, `isTabBarHidden`, `scrollsToTopOnReselect`, `badgeLabel`).
- `useNavItem`, `useMe`: an item's state and re-select click; the person's name and photo (`meQuery`).

The right rail (≥ 1280 px) is a page-level column; Home builds it with 2.1.

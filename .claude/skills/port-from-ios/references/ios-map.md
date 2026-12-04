# iOS app map

Where things live in the iOS app, so a port starts in the right files. Mapped at iOS `beb8e9c` (main, 2026-11-30). Line numbers drift: confirm with `grep -n` before you cite one, and fix this file when it's wrong.

- **Repo root:** `/Users/borislavl/Documents/SwiftUI/TogedaTest3` (written `IOS/` below)
- **App source:** `IOS/TogedaTest3/` (written `SRC/` below). Paths in this file are relative to `SRC/` unless they start with `IOS/`.
- **Only this checkout.** Never read the copies in `~/Downloads/TogedaTest3 …`, `~/conductor/workspaces/TogedaTest3` or `~/.t3/worktrees/TogedaTest3`.
- **iOS conventions:** `SRC/CLAUDE.md` covers the architecture, the `SelectionPath` navigation, shared view models and styling.

## Where decisions live (read these, not only the code)

| Source | Path | What it gives you |
|---|---|---|
| Commit messages | `git -C IOS log --format='%h %ad %s' --date=short -i --grep='<keyword>'` and `git -C IOS log --format='%h %s' -- <files>` | Long, comma-separated behaviour specs, one clause per change. Read the full message with `git show -s <sha>`. |
| Decision memories | `~/.claude/projects/-Users-borislavl-Documents-SwiftUI-TogedaTest3/memory/` (start at `MEMORY.md`) | Product decisions the code doesn't show: join-sheet decisions, no shadows, ticket card design rejected, sync of single and multi-ticket checkout, location optional, … |
| Android port catalog | `IOS/android-handoff/CATALOG.md` (gitignored, local) | Every iOS change since `7ba2edc`, grouped into tickets with Items, Commits, Files and Endpoints. Status there is about Android, not the web. |
| Android handoff packages | `IOS/android-handoff/<slug>/01-overview.md`, `02-api-contract.md`, `phase-*.md` | Rules, exact copy, edge cases and API contracts already pulled from the source. A head start, not the truth: the Swift source wins. |
| Backend tickets | `IOS/*-Backend-Ticket.md` | What the backend does, or was asked to do, for a feature. Tells you what is server-decided. |
| Unit tests | `IOS/UnitTests/*Tests.swift` | Exact specs with inputs and outputs. Port them to Vitest. |

## Feature inventory (`SRC/Core/`, `SRC/Components/`, `SRC/Authentication/`, `SRC/Stripe/`)

| Feature | Main views | View models / logic | Native-only parts |
|---|---|---|---|
| Event page | `Core/EventView/View/EventView.swift`, `Components/AllEventTabsView.swift` (info rows), `UsersListView`, `UserJoinRequestsView`, `UserWaitingListView`, `EditEventView/*`, `DeleteEventSheet` | `Core/EventView/ViewModel/EventViewModel.swift`, `EditEventViewModel` | MapKit, EventKit, GPS check-in |
| Tickets and promo codes | `Core/EventView/View/Tickets/*` (`EventTicketCheckout`, `EditEventTicketsView`, `ParticipantTicketsSheet`, `EventPromoCodeEditorView`, …) | `EventPriceFormatting.swift`, `TicketSaleDeadline.swift`, `EditEventTicketsViewModel`, `EditEventPromoCodesViewModel` | Stripe PaymentSheet |
| Event join sheet | `Core/Home/View/JoinEventSheets/EventJoinSheet.swift`, `EventJoinPages`, `EventTicketsPage`, `EventCheckoutPage`, `EventManagePages`, `EventJoinResultPage`, `JoinEventWelcomeView` | `EventJoinModel.swift`, **`EventJoinRules.swift`** (pure rules: entry page, steps, notices copy, `ArrivalCheck` 50 m) | Lottie, PaymentSheet |
| Club page | `Core/Club/View/ClubView.swift`, `MainClubView`, `ClubMembersView`, `ClubAboutView`, `ClubEventsView`, `ClubMembersListView`, `ClubJoinRequestsView`, `Settings/EditClub*` | `Core/Club/ViewModel/ClubViewModel.swift`, `Managers/ClubsViewModel.swift` | MapKit |
| Club join and tiers | `Core/Home/View/JoinClubSheets/ClubJoinSheet.swift`, `MembershipTiersPage`, `TierCheckoutView`, `SwitchTimingView`, `ClubTiersListView` | `ClubJoinModel.swift` | PaymentSheet |
| Create event or club | `Core/CreateEventView/View/CreateEventView.swift`, `Core/CreateClub/View/*`, `Components/CreateEventClubWrapper/*` | `CreateEventViewModel`, `CreateClubViewModel`, `CreateDraftStore` (JSON plus JPEG drafts) | PhotosUI, MapKit picker, GPS travel mode |
| Feed and filters | `Core/Home/View/HomeView.swift`, `EventsFeedView`, `ClubsFeedView`, `PostCell`, `ClubCell`, `Components/AllInOneFilter/*` | `Managers/PostsViewModel.swift`, `FilterViewModel`, `FeedFilterStore`, `Components/FeedLocation/FeedLocationStore.swift` | GPS feed centre |
| Map | `Core/MapView/View/*` | `MapViewModel`, `MapTileCache` | MapKit, GPS |
| Chat | `Core/MessengerView/View/ChatView.swift`, `InboxView`, `Pins/*`, `Polls/*`, `ShareRequests/*` | `ChatViewModel`, `Managers/WebSocketManager.swift` | **STOMP websocket** (blocker, see below), Core Data drafts |
| Notifications and reviews | `Core/NotificationView/View/*`, `Rating/*` | `RatingViewModel`; the list lives in `WebSocketManager.notificationsList` | push |
| Profile and settings | `Core/ProfileView/View/ProfileView.swift`, `UserProfileView`, `Tabs/*`, `Settings/*`, `EditProfileView/*`, `FriendsListView`, `MyMembershipsView` | `ProfileViewModel`, `EditProfileViewModel`, `Components/PagedListViewModel.swift`, `Managers/UserViewModel.swift` | PhotosUI, MessageUI |
| Wallet (Stripe Connect) | `Stripe/StripeAccountDetailsView/*`, `Stripe/Wallet/WalletCard`, `WalletExplainer` | **`Stripe/Wallet/WalletStatus.swift`** (pure state machine) | Stripe onboarding |
| Search | `Core/Search/View/SearchView.swift`, `RecentSearchesView` | `RecentSearchesViewModel` (UserDefaults) | none |
| Report | `Core/Report/View/*` | `ReportEvidenceViewModel` | PhotosUI evidence |
| Bans | `Core/Bans/View/*` (`BannedUsersView`, `RemovedNotice`) | `BannedUsersViewModel` | none |
| Off-platform links | `Components/OffPlatformLinks/*` (detection, guard, sheets, store) | rules plus 5 test files | none |
| Auth and registration | `Authentication/View/IntroView.swift`, `Login/*`, `Registartion/*` (the typo is real) | `RegistrationViewModel`, `Services/AuthService.swift` | Apple Sign-In, PhotosUI |
| Togeda staff admin | `Core/AdminResponsePanel/*`, the "Togeda Admin" menu sections | `AdminBlockedUsersViewModel` | staff only: out of scope unless asked |

**Dead or legacy, never port:**
- views only previews reference: `MessengerView/View/ChatView2`, `MessageInputView2`
- `Club/View/ClubMemoryView` (commented out) and `NotificationsViewModel.swift` (all commented out)
- `EventView/View/CompletedEventView` (nothing pushes it; `EventView` handles ended events)
- `Core/TestView/*`
- `Core/Onboarding/*` (mode is `.legacy`)

## Networking

- **`Services/APIClient.swift`** (~1862 lines) is a hand-written façade over the generated client. Its sections start at plain `//` comments:

  | Section | Starts at |
  |---|---|
  | `// User` | 344 |
  | `//User Badges` | 699 |
  | `//Event` | 747 |
  | `// MARK: - Event tickets` | 850 |
  | `// MARK: - Event promo codes` | 887 |
  | `//Clubs` | 1106 |
  | `// MARK: - Birthday` | 1429 |
  | `//Stripe` | 1442 |
  | `//Notifications` | 1497 |
  | `//Chat` | 1582 |
  | `//Report` | 1825 |
  | `// Admin` | 1835 |

  The error funnel is `processResponse` (~205–343). It shows a global banner for 400/401/403/404/408/409/429/500 unless the call passes `showBanners: false`. An undocumented 5xx opens a full-screen server error. A 403 that decodes as `AuthBlockedError` triggers `AuthService.handleBlock`.
- **`Services/AuthService.swift`** holds the Cognito and block-case calls: login, signUp, confirm, forgot, refresh, Apple, Google, config, device check, `fetchBlockCase`, `appeal`.
- **Wrapper names ≠ operationIds.** Map through the `client.<operationId>(` call in each wrapper; `scripts/api_map.py` does it for you.

  | iOS wrapper | operationId |
  |---|---|
  | `getEvent` | `getPostById` |
  | `joinEvent` | `tryToJoinPost` |
  | `leaveEvent` | `leavePost` |
  | `cancelJoinRequestForEvent` | `cancelJoinRequestForPost` |
  | `confirmUserLocation` | `sendUserArrival` |
  | `paidEventFees` | `getPostFees` |
  | `getEventParticipants` | `getPostParticipants` |
  | `getAllEvents` | `getAllPosts` |
  | `getClub` | `getClubById` |
  | `joinClub` | `tryToJoinClub` |
  | `subscribeToTier` | `subscribeMemberToTier` |
  | `getChat` | `findChatRoomById` |
  | `report` | `sendReport` |
- **Spec:** `SRC/openapi.yaml` is the iOS copy. It can be newer than app-preview's `openapi/openapi.yaml`; `api_map.py` says when an operation is only in the iOS spec.

## Navigation and links

- **`Managers/NavigationManager.swift`:**
  - `Screen` tabs: home, map, add, message, profile.
  - `SelectionPath`: 39 push destinations, resolved in `App/View/MainTabView.swift` (`navigationDestination` switch, ~105–189).
  - Each case is a candidate web route.
- **Deep links:** `App/ViewModel/URLHandler.swift`.

  | Link | What it opens |
  |---|---|
  | `togedaapp://event?id=` | event |
  | `togedaapp://club?id=` | club |
  | `togedaapp://user?id=` | user profile |
  | `togedaapp://club/{id}/tiers/{tierId}/accept-price-change` | tier price change |
  | `togedaapp://club/{id}/tiers/{tierId}/subscribe` | tier subscribe |
  | `togedaapp://review?id=` | review |
  | `togedaapp://joinRequest?type=&id=` | join requests |
  | `togedaapp://chatRoom?id=` | chat room |
  | `togedaapp://support` | support |

  Universal links are `https://{app|api}.togeda.net/in-app/<kind>?…`. iOS rewrites them to the custom scheme.
- **Share links:** `Helpers/StringHelpers.swift` `createURLLink` builds `https://app.togeda.net/in-app/event?id=` and `/in-app/club?id=`.
  - Profiles are the exception: `https://api.togeda.net/in-app/user?id=`, a host the backend answers itself (1.9 decides the web's).
  - The web renders `/in-app/event?id=`, `/in-app/club?id=` and the two tier links in place through `rewrites()` in `next.config.js` (0.8); `lib/links/app-link.ts` is the web's `transformURL`.
  - A new shareable web page adds its `/in-app/<kind>` entry there.
  - There is no web `/user` page yet.

## Design language

The iOS rules are in `SRC/CLAUDE.md` § Styling Guidelines. The web translation is in `ui-adaptation.md`.

- **Colour sets** (`SRC/Assets.xcassets/*.colorset`). Light | dark values:

  | Colour set | Role | Light | Dark |
  |---|---|---|---|
  | `blackAndWhite` | primary CTA fill and primary text | #000 | #FFF |
  | `testColor` | page background, and CTA text on a `blackAndWhite` fill | #F4F1FC | #000 |
  | `main-secondary-color` | tags, rows, secondary square buttons | #E5E5EA | #3A3A3C |
  | `textColor` | tag text | #474747 | #FFF |
  | `postCellColor` | feed card | #FFF | #1C1C1E |
  | `chat-bubble` | chat bubble | #E0DEE9 | #39393C |
  | `offPlatformLink` | flagged links | #9A5B00 | #FFD60A |

  There is no brand hue: the look is monochrome.
- **Semantic colours:**
  - orange: approval, check-in and location warnings
  - red: errors, destructive, Removed, Ended
  - green: success
  - blue: info
  - interest colours: `Helpers/General.swift` `interestColor`
  - tier palette: `Core/CreateClub/View/CreateMembershipTierView.swift` `TierColorOption`
- **Shapes:**
  - Corner radius 10 dominates (CTAs, tag rectangles, cards, banners), with 14 and 16 on newer cards, 12 on thumbnails and 20 on maps and skeletons.
  - Capsules for pills; circles for avatars and nav buttons.
  - Hero carousels are 2:3.
- **Typography:** SF only.
  - `.subheadline` semibold is the workhorse.
  - `.footnote` for metadata.
  - `.title`/`.title2` bold for page titles; `.title3` bold for section headers.
- **Surfaces:** `.bar` and `.ultraThinMaterial` glass with hairline strokes. **No shadows** (a user rule; see memories).
- **Reusable pieces to read for intent:**

  | Piece | Path |
  |---|---|
  | Tag styles | `Extensions/TagStyle.swift` |
  | Nav buttons | `Extensions/NavButtonStyle.swift` |
  | `TintedIcon`, `CardSurface`, `CardBackground` | `Core/EventView/View/Tickets/AskToJoinInfo.swift` (~142–185) |
  | `TicketCTALabel` (primary, secondary and destructive CTAs) | `EventTicketCheckout.swift` (~326–399) |
  | `CTABar`, `PageHeader`, `NoticeList`/`NoticeRow` ("Good to know"), `JoinErrorBanner`, summary cards | `Core/Home/View/JoinEventSheets/JoinSheetComponents.swift` |
  | Paging sheet with a thin progress bar | `JoinSheetShell.swift` |
  | Toast: success, error and warning; 3 s; pause on tap; swipe up to dismiss | `Components/banner/*` |
  | Skeletons | `Components/CardSkeleton.swift`, `UserListSkeleton.swift`, `Core/Home/View/PostSkeleton.swift`, `Extensions/BlinkingView.swift` (pulse) |
  | Full-screen states | `Components/Sheets/*` (not found, server error, no internet, blocked device), `HiddenPageView`, `PageIsNotAvailableView` |

## Pure logic worth porting as TypeScript plus tests

| File | What it decides |
|---|---|
| `Core/Home/View/JoinEventSheets/EventJoinRules.swift` | Which join page opens, the step order, blocked reasons, "Good to know" copy |
| `Core/EventView/View/Tickets/EventPriceFormatting.swift` | "€20" / "€20.50", Free, range labels, member discount tag |
| `Core/EventView/View/Tickets/TicketSaleDeadline.swift` | Sales-end countdowns, a 3-day "soon" window |
| `Stripe/Wallet/WalletStatus.swift` | Wallet status resolution |
| `Core/ProfileView/View/Components/PagedListViewModel.swift` | Paging: dedupe, keep rows until page 0, drop stale replies |
| `Components/AllInOneFilter/ViewModel/FeedFilterStore.swift`, `FilterViewModel.swift` | Remembered filters, sort → `sortBy` |
| `Components/FeedLocation/FeedLocationStore.swift` | Picked city vs current location, recents |
| `Components/OffPlatformLinks/*` | Off-platform link matching |
| `Helpers/DateHelpers.swift` | "Today" / "Tomorrow" / `dd.MM` / `dd.MM.yyyy`, `HH:mm`; birth date sent as noon UTC |
| `Helpers/StringHelpers.swift` | `formatBigNumbers` (K/M/B), location strings, `createURLLink` |
| `Helpers/Checkers.swift` | email, age and name validation |
| `Constants/GeneralData.swift` | Limits: `EventTicketLimits` (30 tickets, 10 per purchase, price 1–2000, 5-minute hold, 50 promo codes), `ClubLimits`; `TogedaLinks` (terms, privacy, …) |

**Unit tests (`IOS/UnitTests/`):**
- `PagedListViewModelTests`, `WalletStatusTests`, `FeedSortTests`, `FeedFilterStoreTests`, `FeedLocationStoreTests`
- `OffPlatformLink*Tests` (5 files), `LinkTextEditorTests`
- `ChatImageSendTests`, `UnsentRevealTests`, `BadgeTaskSelectionTests`, `TravelModeTests`
- `BackendEnvironmentTests` (iOS-only routing, not portable)

## Native-only capabilities and their web substitutes

| iOS | Web substitute | Notes |
|---|---|---|
| Push (APNs) | none | Say so. Don't promise notifications. |
| STOMP websocket (`WebSocketManager`, `wss://<api host>/ws`) | **Blocker.** | iOS sends `Authorization: Bearer` as a handshake header, which browsers can't set, and live data must go through our server anyway (CLAUDE.md rule 1). Ask before designing anything live; polling through an `/api` route is the fallback. |
| CoreLocation, GPS check-in | `navigator.geolocation`, only after a user action, with a denied state | The event sheet's arrival check (`src/features/event-join/logic/arrival.ts`, 50 m) shows the pattern. |
| MapKit | Google Maps Embed (`LocationMap.tsx`) | |
| PhotosUI, camera, crop | `<input type="file" accept="image/*">` plus `react-easy-crop` | Upload through `/api/uploads/presign`. |
| EventKit add to calendar | Google Calendar link (`ExternalAppsDeepLinks.swift` `createGoogleCalendarEventWeb`) plus a `.ics` download | |
| MessageUI mail | `mailto:` | |
| ShareLink, Instagram stories | Web Share API with a copy-link fallback | No Instagram stories. |
| Apple Sign-In | not on the web today | Email and Google only. |
| Stripe PaymentSheet | Stripe Elements (`src/features/payments/components/StripeCheckout.tsx`) | |
| Keychain, UserDefaults, Core Data | httpOnly cookie for secrets (server); `localStorage` for harmless per-viewer preferences | |
| Haptics, Lottie | none / CSS or SVG animation | |

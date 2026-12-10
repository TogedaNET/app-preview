# features/account-block

The blocked state of a Togeda account (ticket 1.6), ported from iOS
`Components/Sheets/BlockedDeviceView.swift`, `Managers/BlockCaseStore.swift`,
`Services/AuthService.handleBlock` and `App/ViewModel/ContentViewModel.presentBlockCase`.

## Scope

- **`BlockGate`** — mounted once in the root layout. Listens for `ACCOUNT_BLOCKED_EVENT` and takes
  the person to `/blocked`. The route that saw the refusal has already recorded the case and cleared
  the session, so this is a navigation and nothing more.
- **`BlockedScreen`** and its cards — the `/blocked` page: the case number, the moderator's reason,
  the appeal form and the status re-check.
- **`logic/countdown.ts`** — the numbers and labels, pure and tested: the 5-minute cooldown shared by
  the refresh and the appeal, the 4000-character cap, the 320-character reason threshold, and
  `isCaseActive`, the one condition that lets a person leave.

## Not here

- **Detecting a block.** `lib/app-api/block-codes.ts` decides what one is, `lib/http/route-helpers.ts`
  acts on it server-side, and `lib/auth/block-case.ts` owns the cookie. A block can arrive from any
  route, so none of that belongs to a feature slice.
- **Club and event bans.** A different thing entirely: they keep someone out of one club or event and
  must never sign anyone out. `features/event-join` and `features/club-membership` show those as the
  Removed state.
- **Device blocking.** iOS proves the device with Apple DeviceCheck; a browser can't, so
  `submitDeviceCheckToken` is not wrapped (backend ticket B6). Every block the web can receive is
  `ACCOUNT_BANNED`.
- **The admin appeals queue.** Togeda staff tooling, which stays off the web.

## Worth knowing

- **`status === "active"` means the block has been lifted.** Anything else, a failed read included,
  keeps the person on the page (iOS `ContentViewModel.checkStoredBlockCase`).
- **The appeal's identity is captured before the ban.** A banned account is refused everywhere, so
  `/api/users/me` writes the name and email into the cookie while the session still works. Without
  that an appeal reaches support with nothing to identify the sender.
- **Nothing here is enforcement.** Clearing cookies or opening a private window loses the page; the
  ban itself lives on the backend and bites again on the next call.

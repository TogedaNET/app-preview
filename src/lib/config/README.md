# `src/lib/config`

`server-only` (`src/test/architecture.test.ts` checks it). The backend's public `/app/config`, from ticket 0.9.

- `getAppConfig()` (`app-config.ts`) gives `{ offPlatformLinks, deviceBlockingEnabled }` and never throws. The rules are iOS's `AuthService.refreshConfig`:
  - It keeps the answer in this server's memory for 5 minutes after a success.
  - It makes one call at a time.
  - A failure keeps the last values and waits 1 minute before the next try (web only).
  - Before any answer, it uses the bundled list and blocking on.
- `off-platform-links.ts` is the bundled list: iOS's version 2, rule for rule. The backend's list wins whenever it sends one, whatever its version, as on iOS.
- It sends `platform=IOS` until backend ticket B4 adds a web value, so the device-blocking switch is iOS's.
- Nothing here sends the list to the browser. The first ticket that needs it there decides how: a prop from a server parent, or a route.

# `settings`

Settings menu, change password, privacy, blocked users, saved events, delete account, legal and contact links.

- **Routes:** `/settings`, `/settings/password`, `/settings/privacy`, `/settings/blocked`, `/settings/saved`, `/settings/wallet`, `/settings/memberships`, and `/settings/delete-account` in `(focus)`
- **Our `/api` routes:** `/api/users/me/password`, `/api/users/me/privacy`, `/api/users/me/blocked`, `/api/users/me/blocked/[userId]`, `/api/users/me/saved`, `/api/users/me/delete`
- **iOS:** `Core/ProfileView/View/Settings/*`, `UserSettingsView.swift`
- **Tickets:** 1.10 (`docs/web-app/ROADMAP.md`)
- **Code (1.10):**
  - `components/`: `SettingsRow` (the menu's row kinds), `LogOutButton`, `SettingsBackLink`, `ChangePasswordForm`, `PrivacyForm`, `BlockedUsersList`, `SavedEventsGrid` + `SavedEventTile`, `DeleteAccountForm`
  - `logic/`: `change-password` (the warning precedence), `privacy` (the two choices and whether anything changed), `delete-confirmation` (the typed phrase and the paid-events block), `support-block` (the detail block iOS sends with deletion feedback)
  - `hooks/`: `useBlockedUsers`, `useSavedEvents` (both `usePagedList`)
  - `server/`: `me.ts` — `requireSettingsSession` (every page calls it first) and `getSettingsUser`
- **Not here:** Wallet and My Memberships are "coming to the web" pages until 5.1 and 4.3; Edit Profile links to `/profile/edit`, which 1.8 builds. iOS's ADMINISTRATOR sections are not on the web at all.
- **Change Password does not call the backend.** `POST /users/changePassword` takes both passwords as URL query parameters, which writes them into the backend's access logs; the route talks to Cognito's `ChangePassword` instead (`src/lib/auth/cognito.ts`). This is the second place the web routes around that problem — `cognitoConfirmForgotPassword` (1.1) is the first.

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

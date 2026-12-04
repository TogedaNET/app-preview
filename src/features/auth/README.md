# `auth`

Sign-in, register, verify, forgot password, Google and Apple sign-in, and the "sign in to continue" gate that resumes the action. The session client (`useSession`) is in `src/lib/session/`.

- **Routes:** `/login`, `/register`, `/verify`, `/forgot-password`; `/api/auth/*`
- **iOS:** `Authentication/View/IntroView.swift`, `Authentication/Login/*`, `Authentication/Registartion/RegistrationView.swift`, `RegistrationCodeView.swift`, `Services/AuthService.swift`, `Services/GoogleAuthService.swift`
- **Tickets:** 0.2, 0.7 (welcome page, account checks), 1.1, 1.2 (`docs/web-app/ROADMAP.md`)
- **Code:** `components/AuthModal.tsx`, `WelcomePage.tsx` (signed-out `/`, iOS IntroView), `AccountChecks.tsx` (on every page: a deleted account is signed out, a missing profile gets the required About-you step), `SignInButton.tsx` (the shell's Log in), `UserBadge.tsx` (the floating buttons of the pages outside the shell, until 0.8), `GoogleProvider.tsx`; `hooks/useCityAutocomplete.ts`, `usePhotoCrop.ts`; `logic/validation.ts`, `logic/account.ts`; `assets/welcome-collage.jpg` (iOS `intro_image`, flattened onto the canvas colour). The session itself is in `src/lib/session/` and the server side in `src/lib/auth/` and `src/app/api/auth/*`.
- **Shared building blocks it owns:** `AuthDialog` (in-context sign-in), the password and name rules

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

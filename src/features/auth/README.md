# `auth`

Sign-in, register, verify, forgot password, Google and Apple sign-in, and the "sign in to continue" gate that resumes the action. The session client (`useSession`) is in `src/lib/session/`.

- **Routes:** `/login`, `/register`, `/verify`, `/forgot-password`; `/api/auth/*`
- **iOS:** `Authentication/View/IntroView.swift`, `Authentication/Login/*`, `Authentication/Registartion/RegistrationView.swift`, `RegistrationCodeView.swift`, `Services/AuthService.swift`, `Services/GoogleAuthService.swift`
- **Tickets:** 0.2, 0.7 (welcome page, account checks), 1.1, 1.2, 1.5 (`docs/web-app/ROADMAP.md`)
- **Code:**
  - `components/`: `AuthFlowProvider.tsx` (what one step hands the next, in memory — `AuthPagesFlow` for the four pages, `AuthDialogFlow` for the dialog), `LoginForm.tsx`, `RegisterForm.tsx`, `VerifyForm.tsx`, `ForgotPasswordForm.tsx`, `AuthDialog.tsx` (signing in without leaving the page, for the join flows), `PasswordChecklist.tsx`, `PasswordToggle.tsx`, `GoogleButton.tsx`, `WelcomePage.tsx` (signed-out `/`, iOS IntroView), `AccountChecks.tsx` (on every page: a deleted account is signed out, and an account with no profile is sent to `/onboarding` with where it was as `returnTo`), `SignInButton.tsx` (the shell's Log in — a link to `/login`), `GoogleProvider.tsx`
  - `hooks/`: `useGoogleSignIn.ts`, `useHasProfile.ts` (a pending join waits for a finished profile)
  - `logic/`: `cognito-errors.ts` (Cognito's codes → the copy a person reads), `email-subscription.ts` (iOS `EmailSubscriptionChoice`), `validation.ts` (the email rule; the name and birth-date rules moved to `src/lib/validation/profile.ts` in 1.5, where the route schemas can share them), `apple-name.ts` (the name Apple returns on a first sign-in: 1.2 writes the cookie, `/onboarding` reads it into step 1 — **one copy, do not write a second**), `account.ts`
  - `server/`: `email-choice.ts` and `apple-name.ts` (the two httpOnly cookies the sign-up carries to `/onboarding`: the email-updates choice and Apple's name), `refusal.ts`, `signed-in-redirect.ts`
  - `assets/welcome-collage.jpg` (iOS `intro_image`, flattened onto the canvas colour)
  - The password rules are in `src/lib/validation/password.ts`, because the routes' zod schemas share them and `lib/` may not import `features/`. The session itself is in `src/lib/session/` and the server side in `src/lib/auth/` and `src/app/api/auth/*`.
- **Shared building blocks it owns:** `AuthDialog` (in-context sign-in); `Field`, `Tabs` and `Checkbox` went to `components/ui`, and the password, name and birth-date rules to `lib/validation`
- **Finishing the profile is `onboarding`'s**, not this slice's: `AuthModal`'s four auth screens went in 1.1 and its About-you step (`ProfileSetupModal`) in 1.5, replaced by the `/onboarding` route.

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

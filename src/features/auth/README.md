# `auth`

Sign-in, register, verify, forgot password, Google and Apple sign-in, the session client (`useSession`) and the "sign in to continue" gate that resumes the action.

- **Routes:** `/login`, `/register`, `/verify`, `/forgot-password`; `/api/auth/*`
- **iOS:** `Authentication/View/IntroView.swift`, `Authentication/Login/*`, `Authentication/Registartion/RegistrationView.swift`, `RegistrationCodeView.swift`, `Services/AuthService.swift`, `Services/GoogleAuthService.swift`
- **Tickets:** 0.2, 1.1, 1.2 (`docs/web-app/ROADMAP.md`)
- **Code today (moves here in 0.1):** `src/app/components/AuthModal.tsx`, `AuthContext.tsx`, `GoogleProvider.tsx`, `UserBadge.tsx`, `src/app/api/auth/*`, `src/lib/cognito-utils.ts`, `src/lib/verify-jwt.ts`
- **Shared building blocks it owns:** `AuthDialog` (in-context sign-in), `useSession`, password rules

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders) · `schemas.ts` (zod). Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

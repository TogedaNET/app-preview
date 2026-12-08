# `onboarding`

The eight steps a new account answers before it can use the app: name, birth date, gender, city,
occupation, photos, interests and an optional referral code, then `addBasicInfo`. iOS pushes eight
screens; the web swaps one step component inside a single `(focus)` route, so the answers — which
live only in memory — survive going back.

- **Routes:** `/onboarding` (`src/app/(focus)/onboarding/`), which writes through `POST
  /api/users/me/profile`
- **iOS:** `Authentication/Registartion/Registration*View.swift`, `RegistrationViewModel.swift`,
  `Components/RegistrationStepProgressBar.swift`, `Helpers/Checkers.swift`
- **Tickets:** 1.5 (`docs/web-app/ROADMAP.md`); the spec is `ios-port/onboarding/SPEC.md`
- **Uses:** `media` (1.3's `PhotoPicker`, cropper and `useUpload`), `places` (1.4's `PlaceSearch` in
  cities mode), `auth` (`apple-name.ts` for the step 1 pre-fill)
- **Code:**
  - `components/`: `OnboardingFlow.tsx` (the frame: header, progress, the step, the one sticky
    button, the Log Out dialog, and the focus that moves to each step's first control),
    `StepProgress.tsx`, and one file per step — `NameStep`, `BirthdayStep`, `GenderStep`, `CityStep`,
    `OccupationStep`, `PhotosStep`, `InterestsStep`, `ReferralStep`
  - `hooks/`: `useOnboarding.ts` — the answers, the step (pushed to the address so Back walks the
    steps), the warning a press reveals, and the submit
  - `logic/`: `steps.ts` (the eight steps, their icons and titles), `answers.ts` (what each step
    needs, iOS's warning copy, and the `addBasicInfo` body), `interest-sections.ts`,
    `occupation-filter.ts` — all pure, all with `*.test.ts`
  - `server/`: `profile-status.ts` — `hasBasicInfo()`, the gate `(main)/layout.tsx` asks before
    rendering the shell. It fails open: a backend that cannot answer must not lock anyone out.
- **Not here:** the two catalogues (`src/lib/catalog/`) and the field rules
  (`src/lib/validation/profile.ts`) are in `lib/`, because the routes' zod schemas share them and
  `lib/` may not import `features/`.

Who gets sent here: `(main)/layout.tsx` on the server and `AccountChecks` in the browser, both from
`hasBasicInfo`. Where they go afterwards is `returnTo`, checked by `safeReturnTo`; a join that was
interrupted comes back with `?join=1` and the sheet re-opens (`src/hooks/usePendingJoin.ts`) — the
person still confirms it.

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/`
(`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. See
`docs/web-app/ARCHITECTURE.md` §3 for the import rules.

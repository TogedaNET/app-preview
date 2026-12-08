// The email check the sign-in pages run before they submit. Pure: safe in tests.
//
// This file used to hold the password rules with a character class that was not iOS's; ticket 1.1
// moved them to `src/lib/validation/password.ts`, where the routes' zod schemas share one copy.
// Ticket 1.5 did the same with the name and birth-date checks, which only `ProfileSetupModal` used:
// they are onboarding's and the profile route's now, in `src/lib/validation/profile.ts`, with the
// two bugs they had fixed (a missing \p{M}, and a 120-year bound that compared years only).

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

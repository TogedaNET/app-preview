// The Register page's email-updates choice, on its way to onboarding.
//
// The profile is created on a later screen that no longer has the checkbox, so the choice has to
// wait somewhere. iOS keeps it in the keychain under the account that signed in
// (`RegistrationViewModel.swift:218-239`), reads it when it creates the profile and clears it
// (`RegistrationRefferalCodeView.swift:147`, `:153`). The web keeps it in a short-lived httpOnly
// cookie carrying the same user id — never localStorage (ROADMAP § 1.1).
//
// The user id is the whole point. A choice left on this device by another sign-up must never apply
// to the account signing in now, and Google and Apple sign-ups have no choice at all, so they start
// unsubscribed. Commit 86c803e states the rule; `UnitTests/EmailSubscriptionChoiceTests.swift`
// tests it, and those four cases are ported in `email-subscription.test.ts`.
//
// Pure: no React, no server imports. `src/lib/auth/email-choice.ts` owns the cookie itself.

/** What the cookie holds: the choice, and the account it was made for. */
export type EmailSubscriptionChoice = {
  userId: string;
  subscribed: boolean;
};

/**
 * iOS `EmailSubscriptionChoice.load(userId:)`. The choice applies **only** to the account it was
 * made for. Anything else is unsubscribed, because pre-ticked or carried-over consent isn't consent:
 * no choice, another account's choice, no signed-in user, or a value we can't read.
 */
export function emailSubscriptionFor(
  choice: EmailSubscriptionChoice | null,
  userId: string | null | undefined,
): boolean {
  if (!choice || !userId) return false;
  return choice.userId === userId && choice.subscribed === true;
}

/**
 * Reads what was in the cookie. Anything malformed reads as "no choice" rather than throwing, so a
 * tampered or stale cookie can only ever make someone unsubscribed — the safe direction.
 */
export function parseEmailSubscriptionChoice(raw: string | undefined): EmailSubscriptionChoice | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null) return null;
  const { userId, subscribed } = parsed as Record<string, unknown>;
  if (typeof userId !== "string" || userId.length === 0) return null;
  if (typeof subscribed !== "boolean") return null;
  return { userId, subscribed };
}

export function serializeEmailSubscriptionChoice(choice: EmailSubscriptionChoice): string {
  return JSON.stringify({ userId: choice.userId, subscribed: choice.subscribed });
}

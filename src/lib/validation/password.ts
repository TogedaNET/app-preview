// The one place the account password rules live. Ported from iOS, which has three copies of them:
// Authentication/Registartion/View/RegistrationView.swift:292-313 (register),
// Authentication/Login/View/ConfirmForgottenPasswordView.swift:235-256 (a forgotten password),
// and Core/ProfileView/Settings/EditProfileView/View/ChangePasswordView.swift:245-256, which is
// stale: it still carries the narrow [!@#$&*] set from 2024 that the other two replaced in
// 5c519e9 (2025-01-09). We port the wide set the current screens enforce. Ticket 1.10 moves
// Change Password onto this module.
// It lives in `lib/validation/` rather than in `features/auth/logic/` because both the auth forms
// and `lib/app-api/schemas/auth.ts` enforce it, and `lib/` may not import `features/`
// (ARCHITECTURE §3: move a shared piece down instead). Ticket 1.10 is its fifth caller.
// Pure zod-free TypeScript: no React, no server imports, safe anywhere.

/**
 * iOS's special characters, from the regex at `RegistrationView.swift:297`:
 * `[\^\$\*\.\{\}\(\)\?\[\]\-!@#%&/,><':;\|_~`+=]`. Kept as a string, not a regex, so the set is
 * readable and no escaping can silently change it.
 */
export const SPECIAL_CHARACTERS = "^$*.{}()?[]-!@#%&/,><':;|_~`+=";

/**
 * How iOS prints the set to the person (`RegistrationView.swift:395`). It renders the class loosely —
 * `?-!` where the enforced set has `? [ ] - !` — and is shown verbatim, because copy is iOS's.
 * `SPECIAL_CHARACTERS` is what we actually check.
 */
export const SPECIAL_CHARACTERS_LABEL = "[^$*.{}()?-!@#%&/,><':;|_~`+=]";

/** The submit-time message, verbatim from `RegistrationView.swift:306-308`. */
export const PASSWORD_RULES_MESSAGE =
  "Password must be at least 8 characters long, contain at least one uppercase letter, one lowercase letter, one number, and one special character " +
  `${SPECIAL_CHARACTERS_LABEL}.`;

/** The register and reset minimum. Login's own minimum is 6 and lives in `login.ts`. */
export const MIN_PASSWORD_LENGTH = 8;

/** The longest password we accept anywhere, so no field is unbounded (web-rules rule 2). */
export const MAX_PASSWORD_LENGTH = 256;

/** The four conditions iOS shows as a live checklist (`PasswordCondition`, `RegistrationView.swift:317-408`). */
export type PasswordChecks = {
  length: boolean;
  /** iOS shows upper and lower case as one row, and checks them together. */
  letterCase: boolean;
  number: boolean;
  special: boolean;
};

export function passwordChecks(password: string): PasswordChecks {
  return {
    length: password.length >= MIN_PASSWORD_LENGTH,
    letterCase: /[A-Z]/.test(password) && /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    special: [...password].some((c) => SPECIAL_CHARACTERS.includes(c)),
  };
}

/**
 * iOS's `validatePassword`: the five conditions, and **not** the whitespace rule, which iOS keeps
 * separate so it can show its own warning (`RegistrationView.swift:141-145`, `:284-290`).
 */
export function isValidPassword(password: string): boolean {
  return Object.values(passwordChecks(password)).every(Boolean);
}

/**
 * iOS's `whiteSpaces`, which uses `CharacterSet.whitespaces`. `\s` also covers newlines, which that
 * set leaves out; a password field cannot hold one, and rejecting more is the safe direction.
 */
export function hasWhitespace(password: string): boolean {
  return /\s/u.test(password);
}

/** What Register and the password reset both require before they will submit. */
export function isAcceptablePassword(password: string): boolean {
  return (
    password.length <= MAX_PASSWORD_LENGTH &&
    isValidPassword(password) &&
    !hasWhitespace(password)
  );
}

/** iOS's `samePassword`: equal **and** non-empty (`RegistrationView.swift:276-282`). */
export function passwordsMatch(password: string, confirmation: string): boolean {
  return password === confirmation && password.length > 0;
}

// Apple's name, on its way from sign-in to onboarding's first step.
//
// Apple returns a person's first and last name **only on their very first sign-in**, and never
// again. iOS keeps it in app-wide state (`ContentViewModel.appleSignInInfo`) and step 1 reads it
// from there (`RegistrationFullNameView.swift:121-127`). The web has nowhere equivalent: 1.1's
// `AuthFlowProvider` is unmounted by `finish()`, and personal data may not go in `localStorage`
// (CLAUDE.md § Security). So it travels in a short-lived httpOnly cookie carrying the account it
// belongs to — the same mechanism, and the same two-file shape, as the email-updates choice
// (`email-subscription.ts` + `server/email-choice.ts`).
//
// **Two tickets share this.** 1.2 (Apple sign-in) writes the cookie in `/api/auth/apple`; 1.5
// (onboarding) reads it, pre-fills step 1 and deletes it. Both halves are described in
// `ios-port/onboarding/SPEC.md` § "Apple's name" and in 1.2's own spec. 1.5 landed first and wrote
// these two files to 1.2's acceptance criteria; 1.2 imports them and must not write a second copy.
// Until 1.2 ships there is never a cookie, so onboarding simply pre-fills nothing — which is also
// what every email and Google registration does.
//
// Pure: no React, no server imports. `../server/apple-name.ts` owns the cookie itself.

import { isValidName, MAX_NAME_LENGTH } from "~/lib/validation/profile";

/** What the cookie holds: the names, and the account Apple returned them for. */
export type AppleName = {
  /** The Cognito username (`session.user.username`), as the email-choice cookie carries it. */
  userId: string;
  firstName: string;
  lastName: string;
};

/** What step 1 starts with. Empty strings, not undefined: they go straight into the inputs. */
export type NamePrefill = { firstName: string; lastName: string };

export const NO_NAME_PREFILL: NamePrefill = { firstName: "", lastName: "" };

/**
 * The names to pre-fill step 1 with, or empty ones.
 *
 * Like the email-updates choice, this applies **only to the account the cookie names**: a cookie
 * for another user id, a malformed one or none at all pre-fills nothing, so a name can never be
 * borrowed from whoever used this browser last.
 *
 * A pre-filled name must also be able to pass step 1, or the person is handed an error to fix
 * before they have typed anything. Each field is taken only if it is a valid name on its own; the
 * other is still taken if it is. A name is a pre-fill and nothing more — what the person submits is
 * what they left in the fields, validated like anyone else's.
 */
export function appleNameFor(
  name: AppleName | null,
  userId: string | null | undefined,
): NamePrefill {
  if (!name || !userId || name.userId !== userId) return NO_NAME_PREFILL;
  return {
    firstName: usableName(name.firstName),
    lastName: usableName(name.lastName),
  };
}

/**
 * Runs of whitespace become one space, since "Anne  Marie" is the same name; anything that still
 * fails step 1's rule (a hyphen, an apostrophe, a digit, fewer than 3 letters) is dropped rather
 * than rewritten. Guessing at the spelling of someone's name would be worse than an empty field.
 */
function usableName(raw: string): string {
  const name = raw.trim().replace(/\s+/g, " ");
  return isValidName(name) ? name : "";
}

/**
 * Reads what was in the cookie. Anything we cannot read is "no name" rather than an error: a stale
 * or tampered cookie can then only ever cost a pre-fill, which is the safe direction.
 *
 * A name longer than `MAX_NAME_LENGTH` is dropped here (1.2 bounds it on write too), and a value
 * with no usable name at all reads as null.
 */
export function parseAppleName(raw: string | undefined): AppleName | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null) return null;
  const { userId, firstName, lastName } = parsed as Record<string, unknown>;
  if (typeof userId !== "string" || userId.length === 0) return null;
  const first = bounded(firstName);
  const last = bounded(lastName);
  if (first === "" && last === "") return null;
  return { userId, firstName: first, lastName: last };
}

function bounded(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  return trimmed.length > MAX_NAME_LENGTH ? "" : trimmed;
}

export function serializeAppleName(name: AppleName): string {
  return JSON.stringify({
    userId: name.userId,
    firstName: name.firstName,
    lastName: name.lastName,
  });
}

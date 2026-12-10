// The profile rules, in one copy: onboarding's steps check them as you type, and
// `POST /api/users/me/profile` checks them again before the body reaches the backend. A rule the
// browser alone enforced would be no rule at all.
//
// Ported from iOS `Helpers/Checkers.swift`, `Helpers/DateHelpers.swift:167-175` and the eight
// registration views; `profile.test.ts` covers every function. Pure: no zod, no React, no server
// imports, so the forms, the zod schemas and the tests all import the same thing.
//
// This replaces the name and date checks that used to live in `features/auth/logic/validation.ts`
// for `ProfileSetupModal`, which ticket 1.5 deletes. Two were wrong: the letter class was missing
// combining marks (a decomposed "José" failed), and the 120-year bound compared years only.

/** Each name is at least 3 characters after trimming — iOS `RegistrationFullNameView.swift:103`. */
export const MIN_NAME_LENGTH = 3;

/**
 * 100 characters. iOS puts no ceiling on the field, but an unbounded string must never reach a
 * route (web-rules.md rule 2), and 1.2 bounds an Apple-supplied name at the same number.
 */
export const MAX_NAME_LENGTH = 100;

/** iOS `RegistrationOccupationView.swift:130`. */
export const MAX_OCCUPATION_LENGTH = 50;

/**
 * Three characters, the same floor as a name. Edit Profile's Save gate requires it
 * (`EditProfileView.swift:876`); onboarding's own step only asks for a non-empty value, so this is
 * the stricter of the two rules and the one the edit screen and its route both use.
 */
export const MIN_OCCUPATION_LENGTH = 3;

/** `UserDto.profilePhotos`: `minItems: 1`, `maxItems: 6`. */
export const MIN_PHOTOS = 1;
export const MAX_PHOTOS = 6;

/** `UserDto.interests`: `minItems: 5`, `maxItems: 20`, unique. */
export const MIN_INTERESTS = 5;
export const MAX_INTERESTS = 20;

/** iOS `Checkers.swift:22-41` and `:43-66`. */
export const MIN_AGE = 18;
export const MAX_AGE = 120;

/** A referral code: free text on iOS, bounded here for the same reason as the names. */
export const MAX_REFERRAL_CODE_LENGTH = 50;

/**
 * Letters, combining marks and whitespace only — iOS `containsOnlyLetters`
 * (`Checkers.swift:96-113`). So "Anne Marie" passes; "Anne-Marie", "O'Brien" and "Lee2" do not.
 * iOS keeps a hyphen-and-apostrophe version commented out above the live one; we port the live one.
 */
const NAME_SHAPE = /^[\p{L}\p{M}\s]+$/u;

/** iOS trims and collapses runs of newlines (`trimAndLimitWhitespace`); a one-line field can hold none. */
export function trimName(raw: string): string {
  return raw.trim();
}

/** A name as typed: 3–100 characters after trimming, letters, marks and spaces only. */
export function isValidName(raw: string): boolean {
  const name = trimName(raw);
  return (
    name.length >= MIN_NAME_LENGTH &&
    name.length <= MAX_NAME_LENGTH &&
    NAME_SHAPE.test(name)
  );
}

/**
 * Which of step 1's two messages to show, in iOS's order
 * (`RegistrationFullNameView.swift:103-112`). The ceiling is not one of them: the fields stop
 * accepting characters at `MAX_NAME_LENGTH`, so there is nothing to warn about.
 */
export type NameIssue = "tooShort" | "notLetters";

export function nameIssue(first: string, last: string): NameIssue | null {
  const a = trimName(first);
  const b = trimName(last);
  if (a.length < MIN_NAME_LENGTH || b.length < MIN_NAME_LENGTH) return "tooShort";
  if (!NAME_SHAPE.test(a) || !NAME_SHAPE.test(b)) return "notLetters";
  return null;
}

/** The three fields of step 2, as typed (digits only, capped at 2, 2 and 4 characters). */
export type BirthDateParts = { day: string; month: string; year: string };

/**
 * iOS's `validDate`: **exactly** 2, 2 and 4 digits, and a day that exists in the Gregorian calendar.
 * "1/1/2000" is invalid until it is typed as "01/01/2000"; "31/02/2000" is invalid.
 */
export function isCalendarDate({ day, month, year }: BirthDateParts): boolean {
  if (!/^\d{2}$/.test(day) || !/^\d{2}$/.test(month) || !/^\d{4}$/.test(year)) return false;
  const d = Number(day);
  const m = Number(month);
  const y = Number(year);
  if (m < 1 || m > 12 || d < 1) return false;
  return d <= daysInMonth(y, m);
}

function daysInMonth(year: number, month: number): number {
  // Day 0 of the next month is the last day of this one, in UTC so no time zone can shift it.
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Step 2's warnings, one at a time, in iOS's order (`RegistartionAgeView.swift:100-109`). */
export type BirthDateIssue = "invalid" | "tooYoung" | "tooOld";

/**
 * `now` is only ever passed by the tests.
 *
 * The bounds are measured in **UTC** days, where iOS uses the device's calendar. The form and the
 * route then always agree, which matters more than the device's midnight: the alternative lets the
 * browser accept a date the server rejects for a few hours a year.
 */
export function birthDateIssue(
  parts: BirthDateParts,
  now: Date = new Date(),
): BirthDateIssue | null {
  if (!isCalendarDate(parts)) return "invalid";
  return ageIssue(utcDay(Number(parts.year), Number(parts.month), Number(parts.day)), now);
}

function ageIssue(birth: number, now: Date): BirthDateIssue | null {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth() + 1;
  const d = now.getUTCDate();
  // 18 from the 18th birthday on (iOS compares `birthDate <= date18YearsAgo`).
  if (birth > utcDay(y - MIN_AGE, m, d)) return "tooYoung";
  if (birth < utcDay(y - MAX_AGE, m, d)) return "tooOld";
  return null;
}

function utcDay(year: number, month: number, day: number): number {
  return Date.UTC(year, month - 1, day);
}

/**
 * `UserDto.birthDate` is a date-time, so it goes out in UTC. **Noon** UTC keeps the same calendar
 * day in every time zone, where local midnight lands on the day before for anyone east of UTC —
 * iOS `birthDayFromStringToUTCNoonDate` (`DateHelpers.swift:167-175`, commit `36506b6`).
 *
 * Call it with parts `isCalendarDate` accepts; anything else returns null.
 */
export function birthDateToUtcNoon(parts: BirthDateParts): string | null {
  if (!isCalendarDate(parts)) return null;
  return `${parts.year}-${parts.month}-${parts.day}T12:00:00Z`;
}

/** The pattern the route accepts, which is exactly what `birthDateToUtcNoon` produces. */
const UTC_NOON = /^(\d{4})-(\d{2})-(\d{2})T12:00:00Z$/;

/**
 * The route's side of Rules 6–9: the string our own browser code sends, a real calendar day, and an
 * age between 18 and 120. Nothing else is accepted — not a bare date, not another time of day.
 */
export function isValidBirthDate(raw: string, now: Date = new Date()): boolean {
  const match = UTC_NOON.exec(raw);
  if (!match) return false;
  const [, year = "", month = "", day = ""] = match;
  if (!isCalendarDate({ day, month, year })) return false;
  return ageIssue(utcDay(Number(year), Number(month), Number(day)), now) === null;
}

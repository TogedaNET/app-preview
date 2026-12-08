// The account-deletion note, as iOS composes it (`UserSettingsView.swift:224-250`): the person's own
// words, then a fenced block of the account details support needs to act on it.
//
// Composed on the **server**, unlike iOS, which builds it in the view. The browser has no reason to
// hold this person's email, gender or birth date in order to send a sentence of feedback, and the
// `User-Agent` stands in for iOS's device model without the browser having to report anything.
//
// Pure: no React, no server imports, so the composition is tested on its own.
import { MAX_DELETE_FEEDBACK_LENGTH, MAX_FEEDBACK_LENGTH } from "~/lib/app-api/schemas/users";

/** iOS's divider, `UserSettingsView.swift:228`. */
const RULE = "---------------------------------";

const MISSING = "N/A";

export type SupportBlockAccount = {
  firstName: string;
  lastName: string;
  email: string;
  id: string;
  gender: string;
  birthDate: string;
  city?: string;
  country?: string;
};

/**
 * iOS `calculateAge` (`Helpers/DateHelpers.swift:124-141`): whole years from a bare `YYYY-MM-DD`.
 * iOS splits on "-" and needs exactly three integers, so a date-time string gives it nothing and
 * prints "N/A"; this does the same.
 */
export function ageFromBirthDate(birthDate: string, now: Date = new Date()): number | null {
  const parts = birthDate.split("-");
  if (parts.length !== 3) return null;
  const [year, month, day] = parts.map((p) => (/^\d+$/.test(p) ? Number(p) : Number.NaN));
  if (year === undefined || month === undefined || day === undefined) return null;
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null;

  let age = now.getFullYear() - year;
  const monthsApart = now.getMonth() + 1 - month;
  if (monthsApart < 0 || (monthsApart === 0 && now.getDate() < day)) age -= 1;
  return age;
}

/**
 * The string that goes in `AccountDeletionFeedbackDto.feedback`, which the spec caps at 2,000
 * characters. The note is already bounded by the form and its schema, but it is sliced here too, so
 * no composition can overflow the field — iOS's does, and because it never catches the resulting
 * 400 the whole deletion is lost (SPEC §0).
 */
export function composeSupportBlock(
  note: string,
  account: SupportBlockAccount,
  { appVersion, userAgent, now }: { appVersion: string; userAgent: string; now?: Date },
): string {
  const age = ageFromBirthDate(account.birthDate, now);
  const details = [
    RULE,
    `Name: ${account.firstName} ${account.lastName}`,
    `Email: ${account.email}`,
    `User ID: ${account.id}`,
    `Gender: ${account.gender}`,
    `Years: ${age ?? MISSING}`,
    `City: ${account.city ?? MISSING}`,
    `Country: ${account.country ?? MISSING}`,
    `App: Togeda Web ${appVersion}`,
    `Device: ${userAgent || MISSING}`,
    RULE,
  ].join("\n");

  const trimmedNote = note.slice(0, MAX_DELETE_FEEDBACK_LENGTH);
  const composed = `${trimmedNote}\n\n${details}`;
  return composed.length <= MAX_FEEDBACK_LENGTH
    ? composed
    : `${trimmedNote.slice(0, Math.max(0, MAX_FEEDBACK_LENGTH - details.length - 2))}\n\n${details}`;
}

// Telling the two kinds of 403 apart, in the bottom layer so both `core.ts` (which raises the
// block notice) and `errors.ts` (which the flows read) can use it without importing each other.
// Branches on code only, never on message text.

/**
 * Removed and banned from one club or event. A club ban covers its events too. These must **never**
 * sign anyone out — iOS is explicit about it (commit `cb1d878`: "keep those 403s from triggering the
 * app-wide account block"). Same set as iOS `AppError.banErrorCodes`.
 */
export const BAN_CODES: readonly string[] = ["BANNED_FROM_CLUB", "BANNED_FROM_EVENT"];

/**
 * The account or the device itself is blocked: a 403 carrying a block case and a code that isn't an
 * entity ban. Today's codes are `ACCOUNT_BANNED` and `DEVICE_BLOCKED`, and the spec says to treat an
 * unrecognised one as a block as well (`AuthBlockedError.errorCode`). Other 403 codes
 * (`CLUB_MEMBERSHIP_REQUIRED`, …) come without a case and are ordinary refusals.
 */
export function isBlockedRefusal(status: number, code: unknown, caseId: unknown): boolean {
  return (
    status === 403 &&
    typeof code === "string" &&
    code !== "" &&
    typeof caseId === "string" &&
    caseId !== "" &&
    !BAN_CODES.includes(code)
  );
}

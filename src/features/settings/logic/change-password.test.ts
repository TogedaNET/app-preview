import { describe, expect, it } from "vitest";
import { PASSWORD_RULES_MESSAGE } from "~/lib/validation/password";
import { canSubmit, warningFor } from "./change-password";

const GOOD = "Passw0rd!x";
const ALSO_GOOD = "An0ther=Pass";

const form = (currentPassword: string, newPassword: string, confirmation = newPassword) => ({
  currentPassword,
  newPassword,
  confirmation,
});

describe("canSubmit", () => {
  it("allows a valid, confirmed, different new password", () => {
    expect(canSubmit(form("old-one", GOOD))).toBe(true);
  });

  it("refuses a confirmation that doesn't match", () => {
    expect(canSubmit(form("old-one", GOOD, `${GOOD}x`))).toBe(false);
  });

  it("refuses an empty new password even when the confirmation is empty too", () => {
    expect(canSubmit(form("old-one", "", ""))).toBe(false);
  });

  it("refuses a new password that fails the rules", () => {
    expect(canSubmit(form("old-one", "password"))).toBe(false);
    expect(canSubmit(form("old-one", "Passw0rd"))).toBe(false); // no special character
    expect(canSubmit(form("old-one", "Pass w0rd!"))).toBe(false); // whitespace
  });

  it("refuses the old password again", () => {
    expect(canSubmit(form(GOOD, GOOD))).toBe(false);
  });
});

describe("warningFor", () => {
  it("says nothing while the form is good", () => {
    expect(warningFor(form("old-one", GOOD), null)).toBeNull();
  });

  it("puts the mismatch first, ahead of the route's message", () => {
    expect(warningFor(form("old-one", GOOD, "other"), PASSWORD_RULES_MESSAGE)).toBe("The two passwords do not match.");
  });

  it("shows the route's message once the confirmation matches", () => {
    expect(warningFor(form("old-one", GOOD), "Your current password isn't right.")).toBe(
      "Your current password isn't right.",
    );
  });

  it("shows 'different than the old one' only when they really are the same", () => {
    expect(warningFor(form(GOOD, GOOD), null)).toBe("The new password must be different than the old one.");
    // iOS's own branch is inverted and fires here instead; ours does not.
    expect(warningFor(form(ALSO_GOOD, GOOD), null)).toBeNull();
  });
});

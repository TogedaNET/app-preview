// The change-password form's rules, ported from iOS `ChangePasswordView.swift`. Pure, so the
// warning precedence is tested without a form.
import { isAcceptablePassword, passwordsMatch } from "~/lib/validation/password";

/** iOS `ChangePasswordView.swift:116`. */
const MISMATCH = "The two passwords do not match.";
/** iOS `ChangePasswordView.swift:131`. */
const SAME_AS_OLD = "The new password must be different than the old one.";

export type ChangePasswordForm = {
  currentPassword: string;
  newPassword: string;
  confirmation: string;
};

/** iOS `samePassword` (`:233-239`). */
export const confirmationMatches = (form: ChangePasswordForm): boolean =>
  passwordsMatch(form.newPassword, form.confirmation);

/** iOS `differentNewPassword` (`:241-247`). */
export const newPasswordIsDifferent = (form: ChangePasswordForm): boolean => form.currentPassword !== form.newPassword;

/**
 * What iOS's Submit button is enabled by (`:160`): the confirmation matches, the new password passes
 * the rules, and it isn't the old one. The old password's own length isn't checked — iOS doesn't,
 * and Cognito is the authority on whether it is right.
 */
export function canSubmit(form: ChangePasswordForm): boolean {
  return confirmationMatches(form) && isAcceptablePassword(form.newPassword) && newPasswordIsDifferent(form);
}

/**
 * The one warning shown, in iOS's order (`:115-133`): the mismatch first, then whatever the route
 * said, then "different than the old one".
 *
 * **iOS's third branch is inverted** — it reads `displayError && differentNewPassword`, so it fires
 * when the two passwords *are* different and can never appear in the state it describes, while the
 * button's own `disabled` uses `!differentNewPassword` correctly. The bug is not ported.
 *
 * `routeMessage` is what `changePasswordRefusal` produced, never Cognito's own text.
 */
export function warningFor(form: ChangePasswordForm, routeMessage: string | null): string | null {
  if (!confirmationMatches(form)) return MISMATCH;
  if (routeMessage) return routeMessage;
  if (!newPasswordIsDifferent(form)) return SAME_AS_OLD;
  return null;
}

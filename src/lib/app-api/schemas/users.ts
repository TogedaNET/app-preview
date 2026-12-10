import { z } from "zod";
import { isAcceptablePassword, MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, PASSWORD_RULES_MESSAGE } from "~/lib/validation/password";

// What the /api/users/me list routes accept. The person comes from the session, never from a query
// value, so these schemas only bound the paging.

/** iOS's profile page size (ProfileViewModel.swift:226, 287); also `usePagedList`'s default. */
export const PROFILE_PAGE_SIZE = 15;

export const pagedQuerySchema = z.object({
  pageNumber: z.coerce.number().int().min(0).max(1000).default(0),
  pageSize: z.coerce.number().int().min(1).max(50).default(PROFILE_PAGE_SIZE),
});

// What the signed-in person's own routes accept (ticket 1.10: settings).
// Every string is bounded, so no field is unbounded (web-rules.md rule 2), and every rule is checked
// here as well as in the form, so the server never relies on the browser having checked.

/** The spec's own ceiling on `AccountDeletionFeedbackDto.feedback`. */
export const MAX_FEEDBACK_LENGTH = 2000;

/**
 * What the delete form's textarea accepts. The route sends the spec's `feedback` field a composed
 * support block — the person's note plus their account details — so the note itself has to leave
 * room for the rest; `support-block.ts` slices to be certain. iOS has no cap at all and silently
 * loses the whole deletion when the composed string goes over 2000 (SPEC §0).
 */
export const MAX_DELETE_FEEDBACK_LENGTH = 1500;

/** A paged list's query, as `usePagedList` sends it. */
export const pageSchema = z.object({
  page: z.coerce.number().int().min(0).max(10_000),
  size: z.coerce.number().int().min(1).max(50),
});

/**
 * Change password. `newPassword` carries iOS's full rule set; `currentPassword` only has to be
 * accepted, not re-validated against today's rules, exactly as login's does.
 *
 * "The new password must be different than the old one" is iOS's rule
 * (`ChangePasswordView.swift:239-245`), checked here too so it cannot be skipped.
 */
export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(MAX_PASSWORD_LENGTH),
    newPassword: z.string().min(MIN_PASSWORD_LENGTH).max(MAX_PASSWORD_LENGTH).refine(isAcceptablePassword, PASSWORD_RULES_MESSAGE),
  })
  .refine((v) => v.currentPassword !== v.newPassword, {
    message: "The new password must be different than the old one.",
  });

/**
 * User Privacy. Both flags always travel together, as iOS sends them
 * (`UserPrivacyView.swift:176-179`), so a partial write is impossible even though the spec marks
 * each query parameter optional.
 */
export const privacySchema = z.object({
  eventsVisibleToFriendsOnly: z.boolean(),
  clubsVisibleToFriendsOnly: z.boolean(),
});

/**
 * Deleting the account. `confirmation` is the "{FirstName} Delete" phrase, re-checked against the
 * person's real first name on the server: a gate only the browser enforces is not a gate.
 */
export const deleteAccountSchema = z.object({
  confirmation: z.string().max(200),
  feedback: z.string().max(MAX_DELETE_FEEDBACK_LENGTH),
});

export const blockedUserSchema = z.object({
  userId: z.string().min(1).max(100),
});

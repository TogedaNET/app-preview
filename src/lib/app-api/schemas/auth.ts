// What the auth routes accept. The request types in ../types/auth.ts come from these.
// Every string is bounded, so no field is unbounded (web-rules.md rule 2), and the password rules
// are the ported iOS ones, so the server never relies on the browser having checked.
import { z } from "zod";
import {
  isAcceptablePassword,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  PASSWORD_RULES_MESSAGE,
} from "~/lib/validation/password";
import type { Schemas } from "~/lib/api/types";

/** The longest email address RFC 5321 allows. */
const MAX_EMAIL_LENGTH = 254;

const email = z.string().trim().max(MAX_EMAIL_LENGTH).email();

/** The 6 digits Cognito emails (iOS `RegistrationCodeView.swift:42-46`, `:131`). */
const confirmationCode = z.string().trim().length(6);

/** A new account's password: iOS's full rule set (`logic/password.ts`), checked server-side too. */
const newPassword = z
  .string()
  .min(MIN_PASSWORD_LENGTH)
  .max(MAX_PASSWORD_LENGTH)
  .refine(isAcceptablePassword, PASSWORD_RULES_MESSAGE);

export const loginSchema = z.object({
  email,
  // Login's own minimum is 6 (iOS `LoginView.swift:236-242`), and an existing password only has to
  // be accepted, not re-validated against today's rules.
  password: z.string().min(1).max(MAX_PASSWORD_LENGTH),
});

export const registerSchema = z.object({
  email,
  password: newPassword,
});

export const verifySchema = z.object({
  email,
  password: z.string().min(1).max(MAX_PASSWORD_LENGTH).optional(),
  code: confirmationCode,
  /**
   * The Register page's email-updates choice, carried here so the route can put it in the
   * email-choice cookie once the sign-in succeeds (iOS `RegistrationCodeView.swift:105`). It is the
   * last point at which the browser may state it; from here on the server owns it.
   */
  subToEmail: z.boolean().optional(),
});

export const resendSchema = z.object({
  email,
});

/** Step 1 of a forgotten password: the email to check and send a code to. */
export const passwordCheckSchema = z.object({
  email,
});

/** Step 2: the code from the email and the new password. */
export const passwordResetSchema = z.object({
  email,
  password: newPassword,
  code: confirmationCode,
});

export const googleAuthSchema = z.object({
  code: z.string().min(1, "Missing authorization code"),
});

/**
 * The `addBasicInfo` body, so it must satisfy the spec's UserDto, `subToEmail` included (the spec
 * marks it required). Ticket 1.5 owns the rest of these fields.
 *
 * This is **not** what the route accepts: see `profileRequestSchema` below.
 */
export const profileSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  gender: z.enum(["MALE", "FEMALE"]),
  // The spec says date-time, but AuthModal sends YYYY-MM-DD and the backend accepts it.
  birthDate: z.string().min(1),
  visibleGender: z.boolean(),
  occupation: z.string(),
  phoneNumber: z.string(),
  profilePhotos: z.array(z.string()),
  subToEmail: z.boolean(),
  // The spec types this as a string: leave it out when empty rather than sending null.
  referralCodeUsed: z
    .string()
    .optional()
    .transform((code) => (code === "" ? undefined : code)),
  location: z.object({
    name: z.string(),
    // A city has no street address: iOS sends `address: returnedPlace.street`, which is nil for a
    // city (RegistrationViewModel.swift:35-42). The spec marks the field optional too.
    address: z.string().optional(),
    city: z.string(),
    state: z.string(),
    country: z.string(),
    latitude: z.number(),
    longitude: z.number(),
  }),
  interests: z.array(
    z.object({
      name: z.string(),
      icon: z.string(),
      category: z.string(),
    }),
  ),
}) satisfies z.ZodType<Schemas["UserDto"], z.ZodTypeDef, unknown>;

/**
 * What `POST /api/users/me/profile` accepts from the browser: the profile **without**
 * `subToEmail`.
 *
 * The email-updates choice is a consent record, so the browser does not get to state it here. The
 * route reads it from the email-choice cookie that the server itself wrote when the person signed
 * in, and only for the account that cookie names (web-rules.md rule 3; iOS does the same thing with
 * its keychain, `RegistrationRefferalCodeView.swift:147`).
 */
export const profileRequestSchema = profileSchema.omit({ subToEmail: true });

import { z } from "zod";
import { MAX_DESCRIPTION } from "~/lib/validation/description";
import { isAcceptablePassword, MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, PASSWORD_RULES_MESSAGE } from "~/lib/validation/password";
import { isPhotoUrl } from "~/lib/media/photos";
import {
  birthDateIssue,
  isCalendarDate,
  isValidName,
  MAX_INTERESTS,
  MAX_NAME_LENGTH,
  MAX_OCCUPATION_LENGTH,
  MAX_PHOTOS,
  MIN_INTERESTS,
  MIN_NAME_LENGTH,
  MIN_OCCUPATION_LENGTH,
  MIN_PHOTOS,
} from "~/lib/validation/profile";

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

/** A `userId` path segment, in the characters a backend id uses. */
export const userIdSchema = z.object({
  userId: z.string().min(1).max(100),
});

export const blockedUserSchema = userIdSchema;

// --- Friendship (ticket 1.9) ---

/**
 * The three friendship actions that create or answer something. They are POSTs on the backend too,
 * so the verb carries the same meaning on both sides.
 */
export const friendshipActionSchema = z.object({
  action: z.enum(["send", "accept", "deny"]),
});

/** The two that take something away, both DELETEs on the backend. */
export const friendshipRemovalSchema = z.object({
  what: z.enum(["request", "friendship"]),
});

// --- Edit profile (ticket 1.8) ---

/**
 * One About-Me fact or social handle: a bounded string, or `null` to clear it.
 *
 * iOS normalises an empty field to nil before sending (`EditProfileViewModel.swift:142-206`), so the
 * browser sends `null` and never `""`. Accepting `""` here as well would let a cleared field reach
 * the backend as an empty string, which is what iOS set out to avoid.
 */
const clearableText = (max: number) => z.string().trim().min(1).max(max).nullable();

/**
 * A location field the backend may hold as null, absent or a string. Null becomes `undefined` so the
 * value we send back matches the spec, which types these as plain optional strings.
 */
const locationText = (max: number) =>
  z
    .string()
    .max(max)
    .nullish()
    .transform((value) => value ?? undefined);

/** The spec gives these no `maxLength`, so the bounds are ours: long enough to be generous, short
 * enough that no field is unbounded (web-rules.md rule 2). */
export const MAX_SOCIAL_HANDLE_LENGTH = 100;
export const MAX_LINKEDIN_URL_LENGTH = 2048;
export const MAX_ABOUT_FACT_LENGTH = 100;

/** iOS's own range, and the one the form enforces (`EditProfileView.swift:909-919`). */
export const MIN_HEIGHT_CM = 60;
export const MAX_HEIGHT_CM = 280;

/**
 * A LinkedIn profile link. iOS asks the OS "can you open this?"
 * (`EditProfileInstagramView.swift:88-91`), which has no web equivalent; the honest web check is
 * that it parses and is `http(s)`.
 *
 * The scheme test is what stops a `javascript:` or `data:` handle being stored and later clicked:
 * the row renders it as an `href`, so anything else would be a stored-XSS vector.
 */
export function isHttpUrl(raw: string): boolean {
  try {
    const { protocol } = new URL(raw);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

/** iOS's `UserExtraDetailsDto`. Every field is optional and clearable. */
const userDetailsSchema = z.object({
  bio: clearableText(MAX_DESCRIPTION),
  education: clearableText(MAX_ABOUT_FACT_LENGTH),
  personalityType: clearableText(MAX_ABOUT_FACT_LENGTH),
  workout: clearableText(MAX_ABOUT_FACT_LENGTH),
  relationshipStatus: clearableText(MAX_ABOUT_FACT_LENGTH),
  instagram: clearableText(MAX_SOCIAL_HANDLE_LENGTH),
  tiktok: clearableText(MAX_SOCIAL_HANDLE_LENGTH),
  x: clearableText(MAX_SOCIAL_HANDLE_LENGTH),
  linkedin: z.string().trim().min(1).max(MAX_LINKEDIN_URL_LENGTH).refine(isHttpUrl, "The link is invalid.").nullable(),
  height: z.number().int().min(MIN_HEIGHT_CM).max(MAX_HEIGHT_CM).nullable(),
});

/**
 * What `PATCH /api/users/me` accepts: the fields the Edit Profile screen can change, and only those.
 *
 * `phoneNumber` is **not** here. iOS sends the current value back untouched
 * (`EditProfileViewModel.swift:222`), and the web has no screen that edits it (phone verification is
 * dead in iOS). Taking it from the browser would let this route rewrite a phone number that nothing
 * is allowed to change, so the route reads it from the person's own saved profile instead
 * (web-rules.md rule 3).
 *
 * `birthDate` is not here either: it has its own route, because it can only ever be set once. iOS
 * leaves it out of the same body for the same reason (`EditProfileViewModel.swift:214`, commented).
 *
 * `subToEmail` **is** here, unlike onboarding's `profileRequestSchema`. There the browser must not
 * state a consent record it could forge; here the person is changing their own standing preference
 * on a screen that shows them its current value, which is theirs to set.
 */
export const patchProfileSchema = z.object({
  firstName: z.string().trim().min(MIN_NAME_LENGTH).max(MAX_NAME_LENGTH).refine(isValidName, "Please use only letters for your name."),
  lastName: z.string().trim().min(MIN_NAME_LENGTH).max(MAX_NAME_LENGTH).refine(isValidName, "Please use only letters for your name."),
  // iOS's Save gate needs 3 or more (`EditProfileView.swift:876`), stricter than onboarding's 1.
  occupation: z.string().trim().min(MIN_OCCUPATION_LENGTH).max(MAX_OCCUPATION_LENGTH),
  gender: z.enum(["MALE", "FEMALE"]),
  visibleGender: z.boolean(),
  subToEmail: z.boolean(),
  // Only `name`, `latitude` and `longitude` are required, which is what the spec's `BaseLocation`
  // says. The rest are optional because a stored location may genuinely lack them — a city has no
  // street address, and plenty of countries have no state — and a profile saved without one must
  // still be re-savable, or its owner could never change anything else on this screen.
  //
  // `locationText`, not `.optional()`: a backend that has no value for one of these sends **null**,
  // and `.optional()` accepts a missing key but rejects an explicit null. The screen loads the
  // stored location and sends it back untouched, so every account whose location came from the city
  // picker — which fills only `name` and the point — could save nothing at all on this screen.
  location: z.object({
    name: z.string().min(1).max(200),
    address: locationText(300),
    city: locationText(200),
    state: locationText(200),
    country: locationText(200),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  }),
  interests: z
    .array(
      z.object({
        name: z.string().min(1).max(100),
        icon: z.string().min(1).max(16),
        category: z.string().min(1).max(50),
      }),
    )
    .min(MIN_INTERESTS)
    .max(MAX_INTERESTS)
    // The spec marks the array `uniqueItems`; iOS treats the name as the identity.
    .refine((list) => new Set(list.map((i) => i.name)).size === list.length, "Interests must be unique"),
  profilePhotos: z
    .array(z.string().max(2048).refine(isPhotoUrl, "Invalid photo url"))
    .min(MIN_PHOTOS)
    .max(MAX_PHOTOS),
  details: userDetailsSchema,
});

/**
 * The three parts of a `YYYY-MM-DD` string, kept as the padded strings the validators want.
 *
 * `isCalendarDate` requires exactly 2, 2 and 4 digits, so the padding must survive: turning the
 * parts into numbers and back would make `1990-03-05` look like day "5", which it would then
 * refuse.
 */
function dateParts(raw: string) {
  const [year = "", month = "", day = ""] = raw.split("-");
  return { year, month, day };
}

/**
 * The one-time birthday change. `YYYY-MM-DD`, a real calendar date, 18 to 120 years old.
 *
 * The padded shape is required, not coerced: iOS builds the string from its raw fields
 * (`EditProfileBirthdayView.swift:157`) and so sends `1990-3-5` for a single-digit day, which this
 * refuses. The form pads before it sends (SPEC D1c).
 *
 * The age range is re-checked here because a gate only the browser enforces is not a gate. The
 * message order matches the form's and iOS's: shape, then calendar, then age.
 */
export const birthdaySchema = z.object({
  birthDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Please write a valid date.")
    .refine((raw) => isCalendarDate(dateParts(raw)), "Please write a valid date.")
    .refine((raw) => birthDateIssue(dateParts(raw)) === null, "You must be at least 18 years old."),
});

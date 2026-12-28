// Pure rules for the Edit Profile screen (ticket 1.8). No React, no server imports, so every rule
// below is testable on its own.
import { unwrapTypedLinks } from "~/features/links/logic/editor";
import type { Schemas } from "~/lib/api/types";
import {
  MAX_OCCUPATION_LENGTH,
  MIN_INTERESTS,
  MIN_NAME_LENGTH,
  MIN_OCCUPATION_LENGTH,
  MIN_PHOTOS,
  isValidName,
  trimName,
} from "~/lib/validation/profile";
import { heightIssue } from "./height";

/**
 * How a cleared optional field reaches the backend.
 *
 * The browser says `null` to mean "clear this", which is explicit and survives JSON. On the wire the
 * key is *absent* instead, because that is what iOS sends: its generated encoder omits a Swift
 * `nil`, and `convertToPathcUser` builds the whole details object out of optionals
 * (`EditProfileViewModel.swift:142-206`). `JSON.stringify` drops a key whose value is `undefined`,
 * so mapping `null` to `undefined` here produces byte-for-byte the body iOS sends.
 *
 * Why absence and not `null`: the backend is handed the whole `details` object on every save and
 * clears whatever is missing from it. Sending an explicit `null` would be a different request, and
 * the spec types every one of these fields as a plain string.
 */
function cleared<V>(value: V | null): V | undefined {
  // `??` only fires on null and undefined, so `false` and `0` survive unchanged.
  return value ?? undefined;
}

/** The fields the Edit Profile form owns. Not the whole profile: no birthday, no phone number. */
export type EditableProfile = {
  firstName: string;
  lastName: string;
  occupation: string;
  gender: "MALE" | "FEMALE";
  visibleGender: boolean;
  subToEmail: boolean;
  location: Schemas["BaseLocation"];
  interests: Schemas["Interest"][];
  profilePhotos: string[];
  details: {
    bio: string | null;
    education: string | null;
    personalityType: string | null;
    workout: string | null;
    relationshipStatus: string | null;
    instagram: string | null;
    tiktok: string | null;
    x: string | null;
    linkedin: string | null;
    height: number | null;
  };
};

/**
 * Trimming happens here, on save, and never while typing: iOS trims the same three fields at the
 * same moment (`EditProfileView.swift:777-779`), and trimming on every keystroke would move the
 * caret while someone is still typing.
 */
export function trimOnSave(draft: EditableProfile): EditableProfile {
  return {
    ...draft,
    firstName: trimName(draft.firstName),
    lastName: trimName(draft.lastName),
    occupation: draft.occupation.trim().replace(/\s+/g, " "),
    details: { ...draft.details, bio: draft.details.bio === null ? null : draft.details.bio.trim() || null },
  };
}

export type FieldIssue =
  | "firstNameTooShort"
  | "firstNameNotLetters"
  | "lastNameTooShort"
  | "lastNameNotLetters"
  | "occupationTooShort"
  | "occupationTooLong"
  | "tooFewInterests"
  | "noPhotos"
  | "invalidHeight";

/**
 * Every rule the Save gate checks, as a list rather than a single boolean, so the screen can show
 * each warning next to its own field (`EditProfileView.swift:843-897`).
 *
 * The interests issue is reported on its own. iOS computes `interestsError` at line 843 and then
 * never uses it — the "pick at least 5 interests" warning is wired to `occupationError` instead
 * (`:231-232`), so on iOS it appears when the job title is too short and never when the interests
 * are short. Fixed here on the owner's decision (SPEC D1b).
 */
export function fieldIssues(draft: EditableProfile): FieldIssue[] {
  const issues: FieldIssue[] = [];
  const first = trimName(draft.firstName);
  const last = trimName(draft.lastName);
  const occupation = draft.occupation.trim();

  if (first.length < MIN_NAME_LENGTH) issues.push("firstNameTooShort");
  else if (!isValidName(first)) issues.push("firstNameNotLetters");
  if (last.length < MIN_NAME_LENGTH) issues.push("lastNameTooShort");
  else if (!isValidName(last)) issues.push("lastNameNotLetters");

  if (occupation.length < MIN_OCCUPATION_LENGTH) issues.push("occupationTooShort");
  else if (occupation.length > MAX_OCCUPATION_LENGTH) issues.push("occupationTooLong");

  if (draft.interests.length < MIN_INTERESTS) issues.push("tooFewInterests");
  if (draft.profilePhotos.length < MIN_PHOTOS) issues.push("noPhotos");
  if (heightIssue(draft.details.height) !== null) issues.push("invalidHeight");

  return issues;
}

/** Deep value equality for the draft, so "has anything changed?" is answered by the data itself. */
export function sameProfile(a: EditableProfile, b: EditableProfile): boolean {
  return JSON.stringify(normalise(a)) === JSON.stringify(normalise(b));
}

/** Key order must not decide equality, and neither must interest order. */
function normalise(p: EditableProfile) {
  return {
    firstName: p.firstName,
    lastName: p.lastName,
    occupation: p.occupation,
    gender: p.gender,
    visibleGender: p.visibleGender,
    subToEmail: p.subToEmail,
    location: p.location,
    // The order photos are in is meaningful; the order interests are in is not.
    interests: [...p.interests].map((i) => i.name).sort(),
    profilePhotos: p.profilePhotos,
    details: p.details,
  };
}

/**
 * Whether Save does anything, and why not when it doesn't.
 *
 * iOS's `saveButtonCheck` (`EditProfileView.swift:890-897`) is these same ten conditions: every
 * field rule, at least one photo, and something actually changed.
 */
export function canSave(draft: EditableProfile, initial: EditableProfile): boolean {
  return fieldIssues(draft).length === 0 && !sameProfile(draft, initial);
}

/**
 * The request body for `PATCH /api/users/me`, with cleared fields turned into absent ones.
 *
 * `birthDate` is not here, as it is not in iOS's (`EditProfileViewModel.swift:214`, commented out):
 * the birthday has its own route because it can only ever be set once.
 */
export function toPatchBody(draft: EditableProfile) {
  const { details, ...rest } = trimOnSave(draft);
  return {
    ...rest,
    details: {
      bio: cleared(details.bio),
      education: cleared(details.education),
      personalityType: cleared(details.personalityType),
      workout: cleared(details.workout),
      relationshipStatus: cleared(details.relationshipStatus),
      instagram: cleared(details.instagram),
      tiktok: cleared(details.tiktok),
      x: cleared(details.x),
      linkedin: cleared(details.linkedin),
      height: cleared(details.height),
    },
  };
}

/**
 * The Interests row's summary: the first three, each as its icon and name (iOS `interestsOrder1`,
 * `Helpers/StringHelpers.swift:36-45`).
 *
 * Null when none are chosen, which is how the row knows to show "Interests" and "Select" instead
 * (`EditProfileView.swift:201-215`). iOS leaves a trailing space on the joined string; this joins
 * with single spaces, which renders identically and is not a copy of a formatting slip.
 */
export function interestsSummary(interests: ReadonlyArray<{ name: string; icon: string }>): string | null {
  if (interests.length === 0) return null;
  return interests
    .slice(0, 3)
    .map((interest) => `${interest.icon} ${interest.name}`)
    .join(" ");
}

/**
 * The profile as the Bio field shows it: a link the author typed appears as the plain URL it is,
 * not as the markdown that wraps it (`features/links/logic/editor.ts` explains why). The form uses
 * this for both the draft and the unchanged-text baseline, so opening the screen never looks like
 * an edit.
 */
export function seedBio(profile: EditableProfile): EditableProfile {
  const bio = profile.details.bio;
  if (bio === null || bio === undefined) return profile;
  const unwrapped = unwrapTypedLinks(bio);
  return unwrapped === bio ? profile : { ...profile, details: { ...profile.details, bio: unwrapped } };
}

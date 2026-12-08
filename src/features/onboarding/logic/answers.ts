// What the eight steps collect, what each one needs before `Next`, and the body that is finally
// sent. Pure: no React, no server imports, so `answers.test.ts` covers every rule.
//
// iOS keeps the same fields on one `RegistrationViewModel` shared by the eight pushed views, and
// builds the request in `addUserInfoModel()` (`RegistrationViewModel.swift:20-47`).

import type { CatalogInterest } from "~/lib/catalog/interests";
import type { ProfileRequest } from "~/lib/app-api/types/auth";
import type { ResolvedPlace } from "~/lib/app-api/types/places";
import {
  birthDateIssue,
  birthDateToUtcNoon,
  MAX_INTERESTS,
  MAX_OCCUPATION_LENGTH,
  MIN_INTERESTS,
  MIN_PHOTOS,
  nameIssue,
  trimName,
} from "~/lib/validation/profile";
import { toBaseLocation } from "~/features/places/logic/place";
import type { StepId } from "./steps";

export type Gender = "MALE" | "FEMALE";

/** Everything the flow holds. In memory only: a reload starts again (Rule 31). */
export type OnboardingAnswers = {
  firstName: string;
  lastName: string;
  /** The three birth-date fields as typed; digits only, 2, 2 and 4 characters. */
  day: string;
  month: string;
  year: string;
  gender: Gender | null;
  visibleGender: boolean;
  /** A city picked from the list. Typed text alone is not a place (Rule 13). */
  city: ResolvedPlace | null;
  occupation: string;
  /** The uploaded photo URLs, in slot order with the gaps closed (Rule 20). */
  photos: string[];
  interests: CatalogInterest[];
  referralCode: string;
};

/**
 * `prefill` is the name Apple returned on a first sign-in, or two empty strings — which is the case
 * for every email and Google registration (`features/auth/logic/apple-name.ts`).
 *
 * `visibleGender` starts ticked, as iOS does (`RegistrationViewModel.swift:61`).
 */
export function emptyAnswers(prefill: { firstName: string; lastName: string }): OnboardingAnswers {
  return {
    firstName: prefill.firstName,
    lastName: prefill.lastName,
    day: "",
    month: "",
    year: "",
    gender: null,
    visibleGender: true,
    city: null,
    occupation: "",
    photos: [],
    interests: [],
    referralCode: "",
  };
}

/**
 * Why this step cannot be left yet, in the words iOS uses, or null when it can.
 *
 * The button is shown `softDisabled` (1.1's prop, iOS's `disableWithOpacity` plus its tap handler),
 * so pressing it reveals the reason instead of doing nothing.
 */
export function stepWarning(
  step: StepId,
  a: OnboardingAnswers,
  now: Date = new Date(),
): string | null {
  switch (step) {
    case "name": {
      const issue = nameIssue(a.firstName, a.lastName);
      if (issue === "tooShort") return "Each of the fields has to be at least 3 characters long.";
      if (issue === "notLetters") return "Please use only letters for your name.";
      return null;
    }
    case "birthday": {
      const issue = birthDateIssue({ day: a.day, month: a.month, year: a.year }, now);
      if (issue === "invalid") return "Please write a valid date.";
      if (issue === "tooYoung") return "You must be at least 18 years old.";
      if (issue === "tooOld") return "You can't be that old…";
      return null;
    }
    case "gender":
      return a.gender === null ? "Please select your gender." : null;
    case "city":
      // iOS only shows this when the field is *also* empty (`RegistrationLocationView.swift:89`),
      // so someone who typed without picking a city gets a dead button and no explanation. The web
      // shows it in both cases, which is plainly what the warning is for.
      return a.city === null ? "Please enter a location before you proceed." : null;
    case "occupation": {
      // The trimmed value, not iOS's raw one: a space-only occupation passes `isEmpty` there and
      // would then be sent as "", which our own route refuses.
      const occupation = a.occupation.trim();
      if (occupation.length === 0) return "Please fill in the field.";
      if (occupation.length > MAX_OCCUPATION_LENGTH)
        return "Occupation name cannot exceed 50 characters.";
      return null;
    }
    case "photos":
      return a.photos.length < MIN_PHOTOS ? "You have to add at least one profile image." : null;
    case "interests":
      // The cap needs no message: a tap past 20 is ignored (Rule 23), so the count cannot exceed it.
      return a.interests.length < MIN_INTERESTS ? "Select at least 5 interests." : null;
    case "referral":
      return null;
  }
}

/** Whether `Next` acts. Same condition as `stepWarning`, which says why when it does not. */
export const canLeaveStep = (step: StepId, a: OnboardingAnswers, now?: Date): boolean =>
  stepWarning(step, a, now) === null;

/** Step 7's button, which carries the count — `RegistartionInterestsView.swift:126-149`. */
export function interestsButtonLabel(count: number): string {
  if (count < 1) return `Select at least (${MIN_INTERESTS})`;
  if (count < MIN_INTERESTS) return `Select at least (${count}/${MIN_INTERESTS})`;
  return `Next (${count}/${MAX_INTERESTS})`;
}

/**
 * The `addBasicInfo` body, or null when an answer the backend requires is still missing — which the
 * step gates make unreachable, but the types do not know that.
 *
 * `subToEmail` is **not** here: the route reads the email-updates choice from its own httpOnly
 * cookie, for the account that is signed in (Rule 30). Nor is `deviceType`: there is no `WEB` in
 * the spec's enum until backend ticket B4 (§ B4). `phoneNumber` goes unsent, as on iOS.
 */
export function toProfileRequest(a: OnboardingAnswers): ProfileRequest | null {
  const birthDate = birthDateToUtcNoon({ day: a.day, month: a.month, year: a.year });
  if (!birthDate || !a.gender || !a.city) return null;
  const referralCodeUsed = a.referralCode.trim();
  return {
    firstName: trimName(a.firstName),
    lastName: trimName(a.lastName),
    gender: a.gender,
    birthDate,
    visibleGender: a.visibleGender,
    occupation: a.occupation.trim(),
    profilePhotos: a.photos,
    interests: a.interests.map(({ name, icon, category }) => ({ name, icon, category })),
    location: toBaseLocation(a.city),
    // Left out when empty rather than sent as null — the spec types it as a string (Rule 28).
    ...(referralCodeUsed ? { referralCodeUsed } : {}),
  };
}

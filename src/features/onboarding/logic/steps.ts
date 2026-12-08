// The eight steps, in iOS's order. Pure: no React, no server imports.
//
// iOS pushes eight views onto a navigation stack (`RegistrationFullNameView` →
// `RegistartionAgeView` → … → `RegistrationRefferalCodeView`), each one showing
// `RegistrationEmojiProgressBar(currentStep: n)`. The web keeps the order, the count and the icons
// and renders one page that swaps its step, so the answers survive going back (they are in memory,
// and a reload starts again — Rule 31).

import type { IconName } from "~/components/ui/Icon";

export const STEPS = [
  "name",
  "birthday",
  "gender",
  "city",
  "occupation",
  "photos",
  "interests",
  "referral",
] as const;

export type StepId = (typeof STEPS)[number];

export const TOTAL_STEPS = STEPS.length;

/**
 * What the progress bar draws for each step. The icons are iOS's own
 * (`RegistrationStepProgressBar.swift:61-70`), as the nearest Heroicon: `pencil.line` → `pencil`,
 * `birthday.cake.fill` → `cake`, `person.fill` → `user`, `location.fill` → `map-pin`,
 * `briefcase.fill` → `briefcase`, `camera.fill` → `camera`, `sparkles` → `sparkles`,
 * `ticket.fill` → `ticket`.
 */
export const STEP_ICONS: Record<StepId, IconName> = {
  name: "pencil",
  birthday: "cake",
  gender: "user",
  city: "map-pin",
  occupation: "briefcase",
  photos: "camera",
  interests: "sparkles",
  referral: "ticket",
};

/** Each step's `h1`, verbatim from the Swift views. */
export const STEP_TITLES: Record<StepId, string> = {
  name: "What's your name?",
  birthday: "What's your birthday?",
  gender: "What's your gender?",
  city: "Where are you from?",
  occupation: "What do you do?",
  photos: "Add Profile Photos",
  interests: "What are you interested about?",
  referral: "One Last Thing",
};

/** 1-based, as the progress bar and the `?step=` parameter count. */
export const stepNumber = (step: StepId): number => STEPS.indexOf(step) + 1;

export const stepAt = (number: number): StepId | null => STEPS[number - 1] ?? null;

/**
 * The step a `?step=` value names, for the Back button only.
 *
 * The URL is written as the person moves (`history.pushState`), so Back and Forward walk the steps
 * instead of leaving the flow. It is never read on a fresh load: the answers live in memory, so a
 * reload of `?step=5` would show an empty step 5 with four steps of answers missing (Rule 31).
 */
export function stepFromSearch(search: string): StepId | null {
  const raw = new URLSearchParams(search).get("step");
  if (!raw || !/^\d{1,2}$/.test(raw)) return null;
  return stepAt(Number(raw));
}

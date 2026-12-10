"use client";

import { OccupationField } from "~/components/entity/OccupationField";
import type { Onboarding } from "../hooks/useOnboarding";

/**
 * Step 5 (iOS `RegistrationOccupationView`): the occupation, with the 152 bundled suggestions.
 *
 * The field itself is shared with Edit Profile (ticket 1.8), which has the same control. The step's
 * own rules — not empty, at most 50 characters — stay on its Next button, where they were.
 */
export function OccupationStep({ flow }: { flow: Onboarding }) {
  const { answers, update } = flow;
  return <OccupationField value={answers.occupation} onChange={(occupation) => update({ occupation })} />;
}

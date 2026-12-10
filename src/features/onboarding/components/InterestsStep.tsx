"use client";

import { InterestsPicker } from "~/components/entity/InterestsPicker";
import type { Onboarding } from "../hooks/useOnboarding";

/**
 * Step 7 (iOS `RegistartionInterestsView`): 5 to 20 interests, chosen from the six sections.
 *
 * The picker itself is shared with Edit Profile (ticket 1.8), so this step only hands it the
 * answer it owns. The 5-to-20 rule stays on the step's Next button, where it was.
 */
export function InterestsStep({ flow }: { flow: Onboarding }) {
  const { answers, update } = flow;
  return (
    <InterestsPicker value={answers.interests} onChange={(interests) => update({ interests })} />
  );
}

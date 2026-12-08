"use client";

import { INPUT_CLASSES } from "~/components/ui/Field";
import { PlaceSearch } from "~/features/places/components/PlaceSearch";
import type { Onboarding } from "../hooks/useOnboarding";

/**
 * Step 4 (iOS `RegistrationLocationView`): the city, picked from the list — typed text is not a
 * place (Rule 13). 1.4's shared field in **cities** mode does the searching; what a pick means is
 * ours, and here it means the profile's location.
 *
 * Nothing asks for the browser's position: a city is typed, and location stays optional
 * (CLAUDE.md § Product rules).
 */
export function CityStep({ flow }: { flow: Onboarding }) {
  const { answers, update } = flow;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="onboarding-city" className="text-xs font-medium text-fg-muted">
        City
      </label>
      <PlaceSearch
        mode="cities"
        inputId="onboarding-city"
        placeholder="Search for City"
        inputClassName={`${INPUT_CLASSES} border-hairline focus:border-fg/30`}
        // Coming back to this step, the field shows the city already picked, not an empty box.
        initialQuery={answers.city?.name}
        onPick={(city) => update({ city })}
        onClear={() => update({ city: null })}
      />
      <p className="text-sm text-fg-muted">
        Please enter both a city and a country (e.g. “London, United Kingdom”).
      </p>
    </div>
  );
}

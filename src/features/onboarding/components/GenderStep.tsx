"use client";

import { Checkbox } from "~/components/ui/Checkbox";
import type { Gender } from "../logic/answers";
import type { Onboarding } from "../hooks/useOnboarding";

const OPTIONS: ReadonlyArray<{ value: Gender; label: string }> = [
  { value: "MALE", label: "Male" },
  { value: "FEMALE", label: "Female" },
];

/**
 * Step 3 (iOS `RegistrationGenderView`): one of two, nothing chosen at the start, and a tick box —
 * not a switch — for showing it to others, which starts ticked (`RegistrationViewModel.swift:61`).
 *
 * A radio group, because that is what choosing one of two is. Native radios, hidden behind the
 * button that iOS draws: the browser then groups them, moves between them on the arrow keys and
 * announces "1 of 2" without any of it being written here.
 */
export function GenderStep({ flow }: { flow: Onboarding }) {
  const { answers, update } = flow;
  return (
    <div className="flex flex-col gap-4">
      <div role="radiogroup" aria-label="Gender" className="flex flex-col gap-2">
        {OPTIONS.map(({ value, label }) => {
          const chosen = answers.gender === value;
          return (
            <label key={value} className="block cursor-pointer">
              <input
                type="radio"
                name="gender"
                className="peer sr-only"
                checked={chosen}
                onChange={() => update({ gender: value })}
              />
              <span
                className={`flex min-h-12 items-center justify-center rounded-2xl border px-5 py-3.5 text-base font-semibold transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-focus ${
                  chosen
                    ? "border-transparent bg-primary text-on-primary"
                    : "border-hairline-strong bg-fill text-fg-body hover:bg-fill-strong"
                }`}
              >
                {label}
              </span>
            </label>
          );
        })}
      </div>
      <Checkbox
        align="center"
        checked={answers.visibleGender}
        onChange={(visibleGender) => update({ visibleGender })}
      >
        Make my gender visible to others.
      </Checkbox>
    </div>
  );
}

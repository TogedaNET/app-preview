"use client";

import { useId } from "react";

/**
 * One choice out of a few, each with a line of explanation under its label (iOS's settings lists,
 * where a `Picker` row carries a caption).
 *
 * A real `fieldset`/`legend` with one `name` per group, so the arrow keys move inside the group and
 * Tab leaves it, and so a screen reader reads the legend before the first option. `disabled` covers
 * the whole group while something is being saved.
 *
 * Shared by Privacy (1.10) and the event chat's permissions (3.5).
 */
export function RadioGroup<T extends string>({
  legend,
  options,
  labels,
  descriptions,
  value,
  onChange,
  disabled = false,
}: {
  legend: string;
  options: readonly T[];
  labels: Record<T, string>;
  descriptions: Record<T, string>;
  value: T;
  onChange: (next: T) => void;
  disabled?: boolean;
}) {
  const name = useId();
  return (
    <fieldset disabled={disabled}>
      <legend className="mb-3 text-base font-semibold text-fg">{legend}</legend>
      <div className="space-y-3">
        {options.map((option) => (
          <label key={option} className="flex cursor-pointer items-start gap-3">
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            />
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-fg">{labels[option]}</span>
              <span className="mt-0.5 block text-sm text-fg-muted">{descriptions[option]}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

"use client";

import { useId } from "react";

export type RadioOption<T extends string = string> = {
  id: T;
  label: string;
  /** A line of explanation under the label (iOS settings rows, where a `Picker` row has a caption). */
  description?: string;
};

/** Builds options from the label and description records a settings screen already keeps. */
export function radioOptions<T extends string>(
  ids: readonly T[],
  labels: Record<T, string>,
  descriptions: Record<T, string>,
): readonly RadioOption<T>[] {
  return ids.map((id) => ({ id, label: labels[id], description: descriptions[id] }));
}

/**
 * One choice out of a few, as a real `fieldset` of native radios: the arrow keys move between them,
 * Tab leaves the group, a screen reader reads "2 of 4" and the legend before the first option. iOS
 * draws these as rows of circle buttons (`InappropriatePhotoReport`, `EventScamReportView`) and as
 * settings lists with a caption per row (`UserPrivacyView`); a browser has a proper control for both.
 * The rows are at least 44 px, so a thumb can hit them.
 *
 * Two looks, picked by the options themselves rather than by a prop: with descriptions it is the
 * roomier settings list (1.10 Privacy, 3.5 chat permissions), without them the bordered card the
 * report sheets use (2.5).
 */
export function RadioGroup<T extends string>({
  legend,
  legendHidden = false,
  value,
  options,
  onChange,
  error,
  disabled = false,
  className = "",
}: {
  legend: string;
  /** Keeps the legend for screen readers only, where the page already asks the question. */
  legendHidden?: boolean;
  value: T | null;
  options: readonly RadioOption<T>[];
  onChange: (id: T) => void;
  /** Shown under the group, in red, and announced as its description. */
  error?: string;
  /** Covers the whole group while something is being saved. */
  disabled?: boolean;
  className?: string;
}) {
  const name = useId();
  const errorId = `${name}-error`;
  const described = options.some((option) => option.description);

  return (
    <fieldset className={className} disabled={disabled} aria-describedby={error ? errorId : undefined}>
      <legend
        className={
          legendHidden
            ? "sr-only"
            : described
              ? "mb-3 text-base font-semibold text-fg"
              : "mb-2 block text-sm font-semibold text-fg"
        }
      >
        {legend}
      </legend>
      <div className={described ? "space-y-3" : "overflow-hidden rounded-2xl border border-hairline"}>
        {options.map((option, i) => (
          <label
            key={option.id}
            className={
              described
                ? "flex cursor-pointer items-start gap-3"
                : `flex min-h-11 cursor-pointer items-start gap-3 px-3.5 py-3 transition-colors hover:bg-fill ${
                    i > 0 ? "border-t border-hairline" : ""
                  }`
            }
          >
            <input
              type="radio"
              name={name}
              value={option.id}
              checked={value === option.id}
              onChange={() => onChange(option.id)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-fg">{option.label}</span>
              {option.description && (
                <span className="mt-0.5 block text-sm text-fg-muted">{option.description}</span>
              )}
            </span>
          </label>
        ))}
      </div>
      {error && (
        <p id={errorId} className="mt-2 text-xs text-red-400">
          {error}
        </p>
      )}
    </fieldset>
  );
}

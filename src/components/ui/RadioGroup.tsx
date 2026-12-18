"use client";

import { useId } from "react";

export type RadioOption = { id: string; label: string };

/**
 * One choice out of a few, as a real `fieldset` of native radios: the arrow keys move between them,
 * a screen reader reads "2 of 4", and the legend names the question. iOS draws these as rows of
 * circle buttons (`InappropriatePhotoReport`, `EventScamReportView`), which a browser has a proper
 * control for. The rows are at least 44 px, so a thumb can hit them.
 *
 * 1.10's `PrivacyForm` has the same markup inline, from before this existed; moving it over is a
 * follow-up, not this ticket's business.
 */
export function RadioGroup({
  legend,
  legendHidden = false,
  value,
  options,
  onChange,
  error,
  className = "",
}: {
  legend: string;
  /** Keeps the legend for screen readers only, where the page already asks the question. */
  legendHidden?: boolean;
  value: string | null;
  options: readonly RadioOption[];
  onChange: (id: string) => void;
  /** Shown under the group, in red, and announced as its description. */
  error?: string;
  className?: string;
}) {
  const name = useId();
  const errorId = `${name}-error`;

  return (
    <fieldset className={className} aria-describedby={error ? errorId : undefined}>
      <legend className={legendHidden ? "sr-only" : "mb-2 block text-sm font-semibold text-fg"}>{legend}</legend>
      <div className="overflow-hidden rounded-2xl border border-hairline">
        {options.map((option, i) => (
          <label
            key={option.id}
            className={`flex min-h-11 cursor-pointer items-start gap-3 px-3.5 py-3 transition-colors hover:bg-fill ${
              i > 0 ? "border-t border-hairline" : ""
            }`}
          >
            <input
              type="radio"
              name={name}
              value={option.id}
              checked={value === option.id}
              onChange={() => onChange(option.id)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            />
            <span className="min-w-0 flex-1 text-sm font-semibold text-fg">{option.label}</span>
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

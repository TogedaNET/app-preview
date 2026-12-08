"use client";

import { type InputHTMLAttributes, type ReactNode, type Ref, useId } from "react";

/**
 * A labelled text input with its hint and error, wired for screen readers: `htmlFor`,
 * `aria-invalid` and `aria-describedby` all come from one `useId`
 * (`ui-adaptation.md` § primitives). It replaces the hand-rolled `label` + `input` + red `<p>`
 * trio the auth modal repeats.
 *
 * iOS labels its fields with a placeholder alone. The web shows a real label, because a
 * placeholder disappears the moment someone types and never reaches a screen reader as a name.
 * `labelHidden` keeps the label for assistive tech only, where the surrounding heading already
 * says what the field is.
 */
export type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "aria-invalid" | "aria-describedby"> & {
  label: string;
  /** Under the input, in red, and announced as the input's description. */
  error?: string;
  /** Under the input when there is no error. */
  hint?: ReactNode;
  /** A control pinned inside the right edge: the show/hide password button. */
  trailing?: ReactNode;
  /** Visually hidden label, still read out. */
  labelHidden?: boolean;
  ref?: Ref<HTMLInputElement>;
};

/**
 * The text-input look, for the few fields a primitive cannot own: `PlaceSearch` renders its own
 * `<input>` because it is a combobox. One copy, so those fields match `Field`'s exactly.
 */
export const INPUT_CLASSES =
  "w-full rounded-xl border bg-fill px-4 py-3 text-sm text-fg placeholder-fg-faint outline-none transition-colors focus:bg-fill-strong focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-60";

export function Field({
  label,
  error,
  hint,
  trailing,
  labelHidden = false,
  className = "",
  ref,
  ...rest
}: FieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = error ? errorId : hint ? hintId : undefined;

  return (
    <div className={className}>
      <label
        htmlFor={id}
        className={labelHidden ? "sr-only" : "mb-1.5 block text-xs font-medium text-fg-muted"}
      >
        {label}
      </label>
      <div className="relative">
        <input
          ref={ref}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`${INPUT_CLASSES} ${error ? "border-red-500/50 focus:border-red-500/70" : "border-hairline focus:border-fg/30"} ${trailing ? "pr-12" : ""}`}
          {...rest}
        />
        {trailing && (
          <div className="absolute inset-y-0 right-1 flex items-center">{trailing}</div>
        )}
      </div>
      {error ? (
        <p id={errorId} className="mt-1 text-xs text-red-400">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="mt-1 text-xs text-fg-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

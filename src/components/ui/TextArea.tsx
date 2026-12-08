"use client";

import { type ReactNode, type Ref, type TextareaHTMLAttributes, useId } from "react";

/**
 * `Field`'s multi-line sibling: label, textarea, hint and error, wired for screen readers from one
 * `useId` (`htmlFor`, `aria-invalid`, `aria-describedby`). Ticket 1.6's appeal box is its first
 * caller; the create flows and 1.5 are next.
 *
 * `showCount` adds a "n / max" counter, which iOS has no equivalent for: SwiftUI truncates past the
 * limit silently (`BlockedDeviceView.swift:147-149`), and a browser field that stops accepting
 * keystrokes with no explanation reads as broken. The caller still does the truncating, so the cap
 * holds even when text is pasted in.
 */
export type TextAreaProps = Omit<
  TextareaHTMLAttributes<HTMLTextAreaElement>,
  "id" | "aria-invalid" | "aria-describedby"
> & {
  label: string;
  /** Under the textarea, in red, and announced as its description. */
  error?: string;
  /** Under the textarea when there is no error. */
  hint?: ReactNode;
  /** Visually hidden label, still read out. */
  labelHidden?: boolean;
  /** Shows "n / maxLength" beside the label. Needs `maxLength` and `value`. */
  showCount?: boolean;
  ref?: Ref<HTMLTextAreaElement>;
};

const TEXTAREA =
  "w-full rounded-xl border bg-fill px-4 py-3 text-sm text-fg placeholder-fg-faint outline-none transition-colors focus:bg-fill-strong focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-60";

export function TextArea({
  label,
  error,
  hint,
  labelHidden = false,
  showCount = false,
  rows = 6,
  className = "",
  value,
  maxLength,
  ref,
  ...rest
}: TextAreaProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const countId = `${id}-count`;
  const described = [error ? errorId : hint ? hintId : null, showCount ? countId : null].filter(Boolean).join(" ");
  const length = typeof value === "string" ? value.length : 0;

  return (
    <div className={className}>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className={labelHidden ? "sr-only" : "block text-xs font-medium text-fg-muted"}>
          {label}
        </label>
        {showCount && maxLength !== undefined && (
          // polite, and only near the limit: a count read out on every keystroke is unusable.
          <span
            id={countId}
            className={`text-xs tabular-nums ${length >= maxLength ? "text-amber-300" : "text-fg-faint"}`}
            aria-live={length >= maxLength ? "polite" : "off"}
          >
            {length} / {maxLength}
          </span>
        )}
      </div>
      <textarea
        ref={ref}
        id={id}
        rows={rows}
        value={value}
        maxLength={maxLength}
        aria-invalid={error ? true : undefined}
        aria-describedby={described || undefined}
        className={`${TEXTAREA} ${error ? "border-red-500/50 focus:border-red-500/70" : "border-hairline focus:border-fg/30"}`}
        {...rest}
      />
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

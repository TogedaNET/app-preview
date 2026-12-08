"use client";

import type { ReactNode } from "react";
import { Icon } from "./Icon";

/**
 * A checkbox with its label beside it — iOS's `checkmark.square.fill` / `square` button, which the
 * Register screen and onboarding's gender step both use.
 *
 * A real `<input type="checkbox">` does the work (keyboard, form semantics, assistive tech) and is
 * visually hidden; the box is drawn, so the focus ring follows the input through `peer-*`.
 *
 * Not a `Switch`: iOS draws a tick box here, and a switch would say the choice applies at once
 * rather than when the step is submitted.
 */
export function Checkbox({
  checked,
  onChange,
  children,
  align = "start",
  disabled = false,
  className = "",
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** The label. Rendered as text, never as HTML. */
  children: ReactNode;
  /** `start` for a label of several lines, `center` for a single line. */
  align?: "start" | "center";
  disabled?: boolean;
  className?: string;
}) {
  return (
    <label
      className={`flex gap-2.5 text-xs leading-snug text-fg-muted ${
        align === "center" ? "items-center" : "items-start"
      } ${disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"} ${className}`}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden
        className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-focus ${
          align === "start" ? "mt-px" : ""
        } ${checked ? "border-primary bg-primary text-on-primary" : "border-hairline-strong bg-fill"}`}
      >
        {checked && <Icon name="check" className="h-3 w-3" strokeWidth={3} />}
      </span>
      <span>{children}</span>
    </label>
  );
}

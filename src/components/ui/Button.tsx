"use client";

import type { ButtonHTMLAttributes, Ref } from "react";
import { Spinner } from "./Spinner";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "tinted";
type Tone = "emerald" | "amber" | "red" | "blue" | "stone";
type Size = "lg" | "md" | "sm";

const VARIANTS: Record<Exclude<Variant, "tinted">, string> = {
  primary: "bg-primary text-on-primary font-bold hover:bg-primary-hover",
  secondary: "border border-hairline-strong text-fg-body font-semibold hover:bg-glass",
  ghost: "text-fg-soft font-semibold hover:bg-glass hover:text-fg",
  danger: "bg-red-500/15 border border-red-500/30 text-red-300 font-semibold hover:bg-red-500/25",
};

const TONES: Record<Tone, string> = {
  emerald: "bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/30",
  amber: "bg-amber-500/20 border border-amber-500/30 text-amber-300 hover:bg-amber-500/30",
  red: "bg-red-500/20 border border-red-500/30 text-red-300 hover:bg-red-500/30",
  blue: "bg-blue-500/20 border border-blue-500/30 text-blue-300 hover:bg-blue-500/30",
  stone: "bg-fill border border-hairline text-fg-soft hover:bg-fill-hover",
};

const SIZES: Record<Size, string> = {
  lg: "min-h-12 rounded-2xl px-5 py-3.5 text-base",
  md: "min-h-11 rounded-xl px-4 py-3 text-sm",
  sm: "min-h-9 rounded-full px-3.5 py-1.5 text-xs",
};

/**
 * A button's look, for the few places where the thing is really a link — "Log in" in the shell,
 * for instance. A link must stay an `<a>`: it has to be openable in a new tab and followable
 * without JavaScript.
 */
export function buttonClasses({
  variant = "primary",
  tone = "stone",
  size = "md",
  fullWidth = false,
}: { variant?: Variant; tone?: Tone; size?: Size; fullWidth?: boolean } = {}): string {
  const look = variant === "tinted" ? `${TONES[tone]} font-semibold` : VARIANTS[variant];
  return `inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${SIZES[size]} ${look} ${fullWidth ? "w-full" : ""}`;
}

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  tone?: Tone;
  size?: Size;
  /** Shows a spinner and `loadingLabel`, sets aria-busy and disables the button. */
  loading?: boolean;
  loadingLabel?: string;
  fullWidth?: boolean;
  /**
   * Looks disabled and is announced as disabled, but still takes a click — so a form can answer
   * "why can't I submit?" instead of dead-ending. This is what iOS's `disableWithOpacity` plus an
   * `onTapGesture` that reveals the warnings amounts to (`LoginView.swift:191-196`). Use `disabled`
   * when there is genuinely nothing to say.
   */
  softDisabled?: boolean;
  ref?: Ref<HTMLButtonElement>;
};

export function Button({
  variant = "primary",
  tone = "stone",
  size = "md",
  loading = false,
  loadingLabel,
  fullWidth = false,
  softDisabled = false,
  disabled,
  className = "",
  children,
  type = "button",
  ref,
  ...rest
}: ButtonProps) {
  const look = variant === "tinted" ? `${TONES[tone]} font-semibold` : VARIANTS[variant];
  return (
    <button
      ref={ref}
      type={type}
      disabled={Boolean(disabled) || loading}
      aria-busy={loading || undefined}
      aria-disabled={softDisabled || undefined}
      className={`inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${SIZES[size]} ${look} ${fullWidth ? "w-full" : ""} ${softDisabled && !loading ? "opacity-50" : ""} ${className}`}
      {...rest}
    >
      {loading ? (
        <>
          <Spinner />
          {loadingLabel ?? children}
        </>
      ) : (
        children
      )}
    </button>
  );
}

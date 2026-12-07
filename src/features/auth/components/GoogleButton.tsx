"use client";

import { BrandIcon } from "~/components/ui/BrandIcon";
import { Spinner } from "~/components/ui/Spinner";

/**
 * "Continue with" and the Google square, as iOS's intro screen draws it
 * (`IntroView.swift:72-96`). Apple comes with ticket 1.2.
 */
export function GoogleButton({ onClick, busy = false }: { onClick: () => void; busy?: boolean }) {
  return (
    <div>
      <p className="text-center text-xs font-semibold text-fg-muted">Continue with</p>
      <div className="mt-3 flex justify-center">
        <button
          type="button"
          aria-label="Continue with Google"
          aria-busy={busy || undefined}
          disabled={busy}
          onClick={onClick}
          className="flex h-14 w-14 items-center justify-center rounded-xl bg-primary transition-all hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? <Spinner /> : <BrandIcon name="google" className="h-6 w-6" />}
        </button>
      </div>
    </div>
  );
}

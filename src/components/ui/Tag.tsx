import type { ReactNode } from "react";

const TAG = "inline-flex items-center gap-1 rounded-full bg-fill px-3 py-1 text-xs font-medium text-fg-soft";

/**
 * A chip's look, for the chips that are really a link or a button — a profile's social handles and
 * its badges. Add the interactive states with `className`.
 */
export function tagClasses(className = ""): string {
  return `${TAG} ${className}`;
}

/** A chip (iOS TagStyle capsule): an interest or a category. */
export function Tag({ children }: { children: ReactNode }) {
  return <span className={TAG}>{children}</span>;
}

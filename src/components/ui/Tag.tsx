import type { ReactNode } from "react";

const BASE = "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium";

/** The plain chip's look: `Tag` without a toggle, and what `tagClasses` hands out. */
const TAG = `${BASE} bg-fill text-fg-soft`;

/**
 * A chip's look, for the chips that are really a link or a button — a profile's social handles and
 * its badges. Add the interactive states with `className`.
 */
export function tagClasses(className = ""): string {
  return `${TAG} ${className}`;
}

/**
 * A chip (iOS TagStyle capsule): an interest or a category.
 *
 * With `onToggle` it becomes a button that can be picked and unpicked — onboarding's interests step
 * (iOS `InterestCategorySection`, which fills the capsule when it is selected). Without it, a
 * plain label.
 */
export function Tag({
  children,
  selected,
  onToggle,
  disabled = false,
}: {
  children: ReactNode;
  /** Only with `onToggle`. */
  selected?: boolean;
  onToggle?: () => void;
  disabled?: boolean;
}) {
  if (!onToggle) {
    return <span className={TAG}>{children}</span>;
  }
  return (
    <button
      type="button"
      // The pressed state is the chip's meaning, so it is announced, not just drawn.
      aria-pressed={selected}
      disabled={disabled}
      onClick={onToggle}
      className={`${BASE} transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-60 ${
        selected
          ? "bg-primary text-on-primary"
          : "bg-fill text-fg-soft hover:bg-fill-strong hover:text-fg"
      }`}
    >
      {children}
    </button>
  );
}

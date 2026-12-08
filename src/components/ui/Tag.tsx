import type { ReactNode } from "react";

const BASE = "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium";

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
    return <span className={`${BASE} bg-fill text-fg-soft`}>{children}</span>;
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

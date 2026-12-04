import { badgeLabel } from "./nav";

/**
 * The red unread count on a navigation icon. Hidden from screen readers: the item's label carries
 * the count (`navLabel`). Its parent must be `relative`.
 */
export function NavBadge({ count, cap }: { count: number; cap?: number }) {
  const text = badgeLabel(count, cap);
  if (!text) return null;
  return (
    <span
      aria-hidden
      className="absolute -right-2 -top-1.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-semibold leading-none tabular-nums text-fg"
    >
      {text}
    </span>
  );
}

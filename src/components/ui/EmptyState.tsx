import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

/** An icon, or the emoji iOS puts above the words (the three feeds). Exactly one of the two. */
type Art = { icon: IconName; emoji?: never } | { emoji: string; icon?: never };

/**
 * Nothing to show (or it failed to load): an icon or an emoji, a title, an optional line of
 * explanation and an optional action. Some iOS empty states are a title alone (saved events), so
 * `message` is optional rather than invented.
 */
export function EmptyState({
  icon,
  emoji,
  title,
  message,
  action,
}: Art & {
  title: string;
  message?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
      {emoji === undefined ? (
        <Icon name={icon} className="h-9 w-9 text-fg-muted" />
      ) : (
        <span aria-hidden className="text-4xl leading-none">
          {emoji}
        </span>
      )}
      <h3 className="mt-1 text-base font-semibold text-fg">{title}</h3>
      {message && <p className="max-w-xs text-sm text-fg-muted">{message}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

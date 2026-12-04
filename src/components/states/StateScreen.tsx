import type { ReactNode } from "react";
import { Icon, type IconName } from "~/components/ui/Icon";

/**
 * A full-page state (iOS's covers): a large icon, a bold title, a muted message, an optional
 * action under it. `ServerError` and `Offline` use it.
 */
export function StateScreen({
  icon,
  title,
  titleAs: Title = "h1",
  message,
  action,
}: {
  icon: IconName;
  title: string;
  /** h2 when it covers a page that keeps its own h1. */
  titleAs?: "h1" | "h2";
  message: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex min-h-[70dvh] flex-col items-center justify-center gap-6 px-6 py-16 text-center">
      <span className="flex h-24 w-24 items-center justify-center rounded-full bg-fill-strong" aria-hidden>
        <Icon name={icon} className="h-12 w-12 text-fg-muted" strokeWidth={1.25} />
      </span>
      <div className="flex max-w-sm flex-col gap-2">
        <Title className="text-xl font-bold text-fg">{title}</Title>
        <p className="whitespace-pre-line text-sm font-semibold text-fg-muted">{message}</p>
      </div>
      {action && <div className="w-full max-w-sm">{action}</div>}
    </div>
  );
}

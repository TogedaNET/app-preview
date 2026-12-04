import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

/** Nothing to show (or it failed to load): an icon, a title, one line of explanation, an optional action. */
export function EmptyState({
  icon,
  title,
  message,
  action,
}: {
  icon: IconName;
  title: string;
  message: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
      <Icon name={icon} className="h-9 w-9 text-stone-400" />
      <h3 className="mt-1 text-base font-semibold text-white">{title}</h3>
      <p className="max-w-xs text-sm text-stone-400">{message}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

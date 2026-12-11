import { Icon } from "~/components/ui/Icon";

/**
 * "Blocked from Togeda" (iOS `ProfileStatusTags.swift:128-148`): a red-outlined capsule shown on an
 * account a Togeda administrator has banned.
 */
export function AppBlockedTag() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-red-400/40 bg-glass px-2.5 py-1 text-xs font-bold text-red-300">
      <Icon name="no-symbol" className="h-3.5 w-3.5" />
      Blocked from Togeda
    </span>
  );
}

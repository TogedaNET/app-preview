import { Icon } from "~/components/ui/Icon";
import type { CoveredReason } from "~/lib/app-api/types/users";
import { coveredCopy } from "../logic/friendship";
import { AppBlockedTag } from "./AppBlockedTag";

/**
 * A profile with nothing to show: blocked either way, deleted, or banned from Togeda
 * (iOS `UserProfileView.swift:632-830`).
 *
 * iOS draws a grey person icon, the title, then `Unknown` where the occupation, age and city would
 * be, then all three stats at `0`. The web drops the zeros and the `Unknown` row: those are iOS's
 * layout keeping its shape, and on a page they read as facts about a person — "0 Friends" next to
 * "Deleted User" is a claim, not an absence — while the stat cells would be links to nothing.
 *
 * The reason is all this component is given, because the reason is all the server sends.
 */
export function CoveredProfile({ reason }: { reason: CoveredReason }) {
  const { title, message, showsBanTag } = coveredCopy(reason);

  return (
    <section aria-label={title} className="flex flex-col items-center">
      <div className="flex aspect-2/3 w-full max-w-125 items-center justify-center rounded-2xl border border-hairline bg-glass md:aspect-4/5 md:max-w-none">
        <Icon name="user" className="h-32 w-32 text-fg-faint" />
      </div>

      <div className="mt-5 flex flex-col items-center gap-3 text-center">
        <h1 className="text-2xl font-bold tracking-tight text-fg">{title}</h1>
        {showsBanTag && <AppBlockedTag />}
        {message && <p className="max-w-sm text-sm font-semibold text-fg-muted">{message}</p>}
      </div>
    </section>
  );
}

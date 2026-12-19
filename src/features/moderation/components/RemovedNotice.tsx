import { Icon } from "~/components/ui/Icon";
import { TINT_DISC } from "~/components/ui/tint";

/**
 * Shown in place of Join to someone a host or an admin removed and banned (iOS `RemovedNotice`):
 * a red `person.fill.xmark` in its disc, "You were removed", and the scope's own message —
 * "unless the host lets you back in" for an event, "unless an admin lets you back in" for a club,
 * both of which the join rules already word (`EVENT_REMOVED_MESSAGE`, `CLUB_REMOVED_MESSAGE`).
 *
 * The message is the only thing that changes between the two, so the notice takes it as text rather
 * than knowing about events or clubs.
 */
export function RemovedNotice({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-hairline bg-fill p-3.5 text-left">
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${TINT_DISC.red}`}>
        <Icon name="user-minus" className="h-4.5 w-4.5" strokeWidth={1.75} />
      </span>
      <span className="flex min-w-0 flex-col gap-1">
        <span className="text-sm font-semibold text-fg">You were removed</span>
        <span className="text-xs leading-relaxed text-fg-muted">{message}</span>
      </span>
    </div>
  );
}

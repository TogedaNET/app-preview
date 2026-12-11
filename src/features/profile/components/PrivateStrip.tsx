import { Icon } from "~/components/ui/Icon";

/**
 * Where a strip would be, when its owner keeps it for friends (iOS `PrivateEventsTab` and
 * `PrivateClubsTab`, `EventTab.swift:130-190` / `ClubsTab.swift:124-184`).
 *
 * iOS draws three blank card shapes behind a gradient with a padlock over them. The shapes are
 * decoration, so here the lock and the two lines stand on their own.
 */
export function PrivateStrip({ kind }: { kind: "events" | "clubs" }) {
  const title = kind === "events" ? "Events" : "Clubs";

  return (
    <section className="mt-6">
      <div className="flex items-center gap-3">
        <h2 className="text-base font-bold text-fg">{title}</h2>
        <Icon name="lock-closed" className="ml-auto h-4 w-4 text-fg-faint" />
      </div>

      <div className="mt-3 flex flex-col items-center gap-3 rounded-2xl border border-hairline bg-glass px-6 py-8 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-fill">
          <Icon name="lock-closed" className="h-7 w-7 text-fg-muted" />
        </span>
        <p className="text-sm font-semibold text-fg">{title} are private</p>
        <p className="text-xs text-fg-muted">{`Only friends can see this person's ${kind}`}</p>
      </div>
    </section>
  );
}

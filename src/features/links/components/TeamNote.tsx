import { Card } from "~/components/ui/Card";
import { Icon } from "~/components/ui/Icon";

/**
 * The team's own note in the off-platform sheets — iOS `OffPlatformTeamNote`, verbatim. The last
 * paragraph is written for whoever is reading it: somebody who tapped a flagged link, or the author
 * who posted one.
 */
export function TeamNote({ reader }: { reader: "visitor" | "author" }) {
  return (
    <Card padding="md" className="flex flex-col gap-2.5">
      <p className="text-sm font-semibold text-fg">A note from us</p>
      <div className="flex flex-col gap-2 text-sm text-fg-muted">
        <p>We&apos;re not trying to keep you online. We&apos;re trying to get you out there.</p>
        <p>
          Togeda is for finding people who love what you love, and actually meeting them: on a morning
          run, over a board game, at a dinner for six.
        </p>
        {reader === "visitor" ? (
          <p>
            When a group moves to an outside chat, it often becomes one more feed to scroll. If you do
            go, we hope it still ends with real people, face to face. That&apos;s the part that
            matters to us.
          </p>
        ) : (
          <p>
            When a group moves to an outside chat, it often becomes one more feed to scroll.
            You&apos;ve already done the hardest part by bringing people together. Keep the
            conversation here, and let the next step happen in person.
          </p>
        )}
      </div>
      <p className="flex items-center gap-1.5 pt-0.5 text-xs font-semibold text-fg">
        <Icon name="heart" className="h-4 w-4 text-pink-400" />
        The Togeda team
      </p>
    </Card>
  );
}

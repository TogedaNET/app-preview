// The event page's participants card: the count against the limit, then the avatars.
import type { MiniUser } from "~/lib/api/types";
import ParticipantScroller from "~/components/entity/ParticipantScroller";
import { Section } from "~/components/ui/Section";

export function EventParticipantsCard({ participants, count, max }: { participants: MiniUser[]; count: number; max: number }) {
  return (
    <Section
      title="Participants"
      blur
      className="overflow-hidden"
      aside={
        <span className="text-sm text-fg-soft">
          <span className="font-semibold text-fg">{count}</span>
          {max > 0 && <span className="font-semibold text-fg"> / {max}</span>} going
        </span>
      }
    >
      <ParticipantScroller participants={participants} count={count} type="event" />
    </Section>
  );
}

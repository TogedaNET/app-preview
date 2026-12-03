// The club page's members card: the count, then the avatars.
import type { MiniUser } from "~/lib/api/types";
import ParticipantScroller from "~/components/entity/ParticipantScroller";
import { Section } from "~/components/ui/Section";

export function ClubMembersCard({ members, count }: { members: MiniUser[]; count: number }) {
  return (
    <Section
      title="Members"
      blur
      className="overflow-hidden"
      aside={
        <span className="text-sm text-fg-soft">
          <span className="font-semibold text-fg">{count}</span> members
        </span>
      }
    >
      <ParticipantScroller participants={members} count={count} type="club" />
    </Section>
  );
}

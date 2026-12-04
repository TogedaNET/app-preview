// The club page's members card: the count, then the avatars.
import type { MiniUser } from "~/lib/api/types";
import ParticipantScroller from "~/components/entity/ParticipantScroller";

export function ClubMembersCard({ members, count }: { members: MiniUser[]; count: number }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-sm">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-stone-400">
          Members
        </h2>
        <span className="text-sm text-stone-300">
          <span className="font-semibold text-white">{count}</span> members
        </span>
      </div>
      <ParticipantScroller participants={members} count={count} type="club" />
    </section>
  );
}

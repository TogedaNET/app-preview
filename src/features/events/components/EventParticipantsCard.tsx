// The event page's participants card: the count against the limit, then the avatars.
import type { MiniUser } from "~/lib/api/types";
import ParticipantScroller from "~/components/entity/ParticipantScroller";

export function EventParticipantsCard({ participants, count, max }: { participants: MiniUser[]; count: number; max: number }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-sm">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-stone-400">
          Participants
        </h2>
        <span className="text-sm text-stone-300">
          <span className="font-semibold text-white">{count}</span>
          {max > 0 && <span className="font-semibold text-white"> / {max}</span>} going
        </span>
      </div>
      <ParticipantScroller participants={participants} count={count} type="event" />
    </section>
  );
}

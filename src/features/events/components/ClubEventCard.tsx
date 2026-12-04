import type { Club, Post } from "~/lib/api/types";
import { TierCapsule } from "~/features/club-membership/components/TierCapsule";
import { Icon } from "~/components/ui/Icon";

/**
 * The event's club, first in its details (iOS AllEventTabsView): the club as a link, then the tiers
 * a members-only event allows, as capsules.
 */
export function ClubEventCard({ club, clubId, requiredTiers }: { club: Club | null; clubId: string; requiredTiers: Post["requiredTiers"] }) {
  const tiers = [...(requiredTiers ?? [])].sort((a, b) => a.sortOrder - b.sortOrder);
  if (!club && tiers.length === 0) return null;
  const image = club?.images[0];
  return (
    <section className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-sm" aria-label="Club">
      {club && (
        <a
          href={`/club?id=${encodeURIComponent(clubId)}`}
          className="-m-2 flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        >
          {image ? (
            <img src={image} alt="" width={40} height={40} loading="lazy" decoding="async" className="h-10 w-10 shrink-0 rounded-full object-cover" />
          ) : (
            <span className="h-10 w-10 shrink-0 rounded-full bg-white/10" aria-hidden />
          )}
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 text-sm font-semibold text-white">{club.title}</span>
            <span className="block text-xs font-bold text-stone-400">Club Event</span>
          </span>
          <Icon name="chevron-right" className="h-4 w-4 shrink-0 text-stone-500" strokeWidth={2} />
        </a>
      )}
      {tiers.length > 0 && (
        <>
          {club && <div className="my-4 h-px bg-white/10" />}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-0.5 flex items-center gap-1.5 text-xs font-bold text-stone-400">
              <Icon name="check-badge" className="h-4 w-4" strokeWidth={2} />
              Allowed Tiers:
            </span>
            {tiers.map((tier) => (
              <TierCapsule key={tier.id} tier={tier} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

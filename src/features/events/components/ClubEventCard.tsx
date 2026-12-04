import Link from "next/link";
import type { Club, Post } from "~/lib/api/types";
import { clubPath } from "~/lib/links/urls";
import { TierCapsule } from "~/features/club-membership/components/TierCapsule";
import { Card } from "~/components/ui/Card";
import { Divider } from "~/components/ui/Divider";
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
    <Card as="section" padding="lg" blur aria-label="Club">
      {club && (
        <Link
          href={clubPath(clubId)}
          className="-m-2 flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-glass focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          {image ? (
            <img src={image} alt="" width={40} height={40} loading="lazy" decoding="async" className="h-10 w-10 shrink-0 rounded-full object-cover" />
          ) : (
            <span className="h-10 w-10 shrink-0 rounded-full bg-fill-strong" aria-hidden />
          )}
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 text-sm font-semibold text-fg">{club.title}</span>
            <span className="block text-xs font-bold text-fg-muted">Club Event</span>
          </span>
          <Icon name="chevron-right" className="h-4 w-4 shrink-0 text-fg-faint" strokeWidth={2} />
        </Link>
      )}
      {tiers.length > 0 && (
        <>
          {club && <Divider className="my-4" />}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-0.5 flex items-center gap-1.5 text-xs font-bold text-fg-muted">
              <Icon name="check-badge" className="h-4 w-4" strokeWidth={2} />
              Allowed Tiers:
            </span>
            {tiers.map((tier) => (
              <TierCapsule key={tier.id} tier={tier} />
            ))}
          </div>
        </>
      )}
    </Card>
  );
}

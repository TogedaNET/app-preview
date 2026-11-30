"use client";

import { TierCapsule } from "../components/membership/parts";
import { useClubMembership } from "./ClubMembershipProvider";

/**
 * The club's tiers on the page itself (web-only), as capsules like the event's "Allowed Tiers:".
 * A tier opens the join sheet with it picked (after sign-in), or the tier manager for members.
 */
export function MembershipSection() {
  const { tiers, open } = useClubMembership();
  if (tiers.length === 0) return null;
  return (
    <section aria-labelledby="membership-heading" className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-sm">
      <h2 id="membership-heading" className="mb-4 text-xs font-semibold uppercase tracking-widest text-stone-400">
        Membership
      </h2>
      <div className="flex flex-wrap gap-2">
        {tiers.map((tier) => (
          <TierCapsule key={tier.id} tier={tier} onClick={() => open(tier.id)} />
        ))}
      </div>
    </section>
  );
}

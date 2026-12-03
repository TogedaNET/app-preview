"use client";

import { Section } from "~/components/ui/Section";
import { TierCapsule } from "./TierCapsule";
import { useClubMembership } from "./ClubMembershipProvider";

/**
 * The club's tiers on the page itself (web-only), as capsules like the event's "Allowed Tiers:".
 * A tier opens the join sheet with it picked (after sign-in), or the tier manager for members.
 */
export function MembershipSection() {
  const { tiers, open } = useClubMembership();
  if (tiers.length === 0) return null;
  return (
    <Section title="Membership" blur>
      <div className="flex flex-wrap gap-2">
        {tiers.map((tier) => (
          <TierCapsule key={tier.id} tier={tier} onClick={() => open(tier.id)} />
        ))}
      </div>
    </Section>
  );
}

"use client";

import type { CSSProperties } from "react";
import type { MembershipTier } from "~/lib/app-api/types/clubs";
import { tierAccent } from "../logic/tier-format";

/**
 * A tier as a small capsule: its name on a soft gradient of its colour (iOS tierBadge, the
 * event's "Allowed Tiers:"). A button when `onClick` is set.
 */
export function TierCapsule({
  tier,
  onClick,
}: {
  tier: Pick<MembershipTier, "name" | "colour">;
  onClick?: () => void;
}) {
  const accent = tierAccent(tier.colour) ?? "#8E8E93";
  const style: CSSProperties = {
    backgroundImage: `linear-gradient(135deg, ${accent}33, ${accent}0F)`,
    borderColor: `${accent}73`,
  };
  const className =
    "inline-flex items-center rounded-full border bg-white/5 px-2.5 py-1 text-xs font-semibold text-white";
  if (!onClick) {
    return (
      <span style={style} className={className}>
        {tier.name}
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      style={style}
      className={`${className} min-h-8 transition-transform hover:brightness-125 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60`}
    >
      {tier.name}
    </button>
  );
}

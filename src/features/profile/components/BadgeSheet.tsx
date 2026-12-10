"use client";

import { Sheet } from "~/components/ui/Sheet";
import type { Badge } from "~/lib/api/types";

/**
 * What a badge means. iOS has no such screen — it only shows the badge chips — but a chip that
 * carries a description and can't be read would be a dead end on the web, so selecting one opens
 * the badge's own title and description here (SPEC open question 1).
 */
export function BadgeSheet({ badge, onClose }: { badge: Badge; onClose: () => void }) {
  return (
    <Sheet title={badge.title} onClose={onClose} size="sm">
      <div className="flex flex-col items-center gap-3 text-center">
        <span aria-hidden className="flex h-20 w-20 items-center justify-center rounded-full bg-fill text-4xl">
          {badge.image ?? "⭐️"}
        </span>
        <p className="text-sm leading-relaxed text-fg-soft">{badge.description}</p>
      </div>
    </Sheet>
  );
}

"use client";

import { Icon } from "~/components/ui/Icon";
import { RichText } from "~/components/ui/RichText";

// A member's price note on the ticket and checkout pages.

export function MemberNote({ text }: { text: string }) {
  return (
    <p className="flex items-start gap-2 text-xs leading-relaxed text-stone-400">
      <Icon name="check-badge" className="mt-px h-4 w-4 shrink-0 text-emerald-300" strokeWidth={2} />
      <span>
        <RichText text={text} />
      </span>
    </p>
  );
}

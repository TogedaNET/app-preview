"use client";

import { useState } from "react";
import { ICON_BUTTON } from "~/components/layout/BackButton";
import { Icon } from "~/components/ui/Icon";
import { type EntityKind, shareUrl } from "~/lib/links/urls";
import { ShareSheet } from "./ShareSheet";

const LABELS: Record<EntityKind | "user", string> = {
  event: "Share event",
  club: "Share club",
  user: "Share profile",
};

/**
 * The page's share control: a round icon button in the top bar that opens the share sheet
 * (iOS has a paperplane in the body and a "Share via" row in the ⋯ menu — 3.1 builds that menu).
 */
export function ShareButton({ kind, id }: { kind: EntityKind | "user"; id: string }) {
  const [open, setOpen] = useState(false);
  const label = LABELS[kind];

  return (
    <>
      <button type="button" aria-label={label} onClick={() => setOpen(true)} className={ICON_BUTTON}>
        <Icon name="share" className="h-6 w-6" strokeWidth={2} />
      </button>
      {open && <ShareSheet title={label} url={shareUrl(kind, id)} onClose={() => setOpen(false)} />}
    </>
  );
}

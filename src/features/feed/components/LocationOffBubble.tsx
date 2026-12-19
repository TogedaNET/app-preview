"use client";

import { useState } from "react";
import { Button } from "~/components/ui/Button";
import { Icon } from "~/components/ui/Icon";
import { NoticeList, type Notice } from "~/components/ui/NoticeList";
import { PageHeader, SheetFooter } from "~/components/ui/PageHeader";
import { Sheet } from "~/components/ui/Sheet";
import { useFeedLocation } from "./FeedLocationProvider";

/**
 * What location adds while it is off (iOS `LocationOffSheet`). The four notices are iOS's, word for
 * word; the icons are the nearest Heroicons, because there is no slashed pin or map in the set
 * (SPEC D9).
 */
const MISSING: readonly Notice[] = [
  {
    id: "feed",
    icon: "map-pin",
    tint: "blue",
    title: "Events around you",
    message: "Your feed starts from where you are right now, not a city's center.",
  },
  {
    id: "checkin",
    icon: "viewfinder-circle",
    tint: "emerald",
    title: "Checking in yourself",
    message: "Confirm your arrival at check-in events on your own.",
  },
  {
    id: "travel",
    icon: "paper-airplane",
    tint: "blue",
    title: "Travel events",
    message: "Events you create far from home can't be marked as travel events.",
  },
  {
    id: "map",
    icon: "map",
    tint: "emerald",
    title: "Your spot on the map",
    message: "See where you are and what's close.",
  },
];

/**
 * "Location is off": press it for what location adds and how to turn it back on (iOS
 * `LocationOffBubble`). It belongs in the location sheet and, from the check-in ticket on, on a
 * check-in event's page — nowhere else (CLAUDE.md § Product rules).
 */
export function LocationOffBubble({ message }: { message: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="flex w-full items-start gap-3 rounded-[10px] border border-amber-500/25 bg-amber-500/8 p-3.5 text-left transition-colors hover:bg-amber-500/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-amber-300">
          <Icon name="map-pin" className="h-4.5 w-4.5" strokeWidth={1.75} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-fg">Location is off</span>
          <span className="mt-0.5 block text-xs leading-relaxed text-fg-muted">{message}</span>
        </span>
        <Icon name="chevron-right" className="mt-2 h-3.5 w-3.5 shrink-0 text-fg-faint" strokeWidth={2} />
        <span className="sr-only">Shows what location adds and how to turn it on</span>
      </button>
      {open && <LocationOffSheet onClose={() => setOpen(false)} />}
    </>
  );
}

/**
 * The sheet the bubble opens. iOS's "Turn on location" takes the person to the Settings app; no web
 * API opens a browser's site settings, so once the browser has refused, the sheet says how to allow
 * it and offers to try again — the same step, honestly (SPEC D5).
 */
function LocationOffSheet({ onClose }: { onClose: () => void }) {
  const { access, locating, chooseCurrentLocation } = useFeedLocation();
  const refused = access === "off";

  async function turnOn() {
    const got = await chooseCurrentLocation();
    if (got) onClose();
  }

  return (
    <Sheet title="Location is off" hideTitle onClose={onClose} busy={locating}>
      <div className="flex flex-col gap-5">
        <PageHeader
          icon="map-pin"
          tint="amber"
          title="Location is off"
          subtitle="Togeda works without it, but you're missing a few things."
        />

        {refused && (
          <p className="rounded-xl border border-hairline bg-fill px-4 py-3 text-xs leading-relaxed text-fg-muted">
            Your browser is blocking location for Togeda. Allow it in your browser&apos;s site
            settings for this site, then try again.
          </p>
        )}

        <NoticeList title="What you're missing" notices={MISSING} />

        <SheetFooter>
          <Button fullWidth size="lg" loading={locating} loadingLabel="Locating…" onClick={() => void turnOn()}>
            {refused ? "Try again" : "Turn on location"}
          </Button>
          <Button fullWidth size="lg" variant="secondary" disabled={locating} onClick={onClose}>
            Not now
          </Button>
        </SheetFooter>
      </div>
    </Sheet>
  );
}

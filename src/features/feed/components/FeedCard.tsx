"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "~/components/ui/Icon";
import { Menu, type MenuItem } from "~/components/ui/Menu";
import { Spinner } from "~/components/ui/Spinner";

// The pieces both full feed cards are built from (iOS PostCellSkeleton / ClubCellSkeleton): the
// frame, the header row, the photo, and the round buttons under it. The compact photo tiles of 1.7
// (`EventCard`, `ClubCard`) are a different card for a different place and stay as they are.

/** The card's frame. `article`, because each card is a thing in its own right on the page. */
export function FeedCardShell({ children }: { children: ReactNode }) {
  return (
    <article className="overflow-hidden rounded-2xl border border-hairline bg-glass">{children}</article>
  );
}

/** The header row: who and what, with the ⋯ menu at the end. */
export function FeedCardHeader({
  avatar,
  title,
  subtitle,
  menu,
}: {
  avatar: ReactNode;
  /** The event's or club's own name: the card's heading. */
  title: ReactNode;
  subtitle: ReactNode;
  menu: readonly MenuItem[];
}) {
  return (
    <div className="flex items-center gap-3 p-3">
      {avatar}
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-sm font-semibold text-fg">{title}</h2>
        <div className="mt-0.5 flex min-w-0 items-center gap-1 text-xs font-semibold text-fg-muted">{subtitle}</div>
      </div>
      <Menu
        items={menu}
        align="end"
        trigger={(props) => (
          <button
            {...props}
            aria-label="More"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-fg-muted hover:bg-glass hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <Icon name="ellipsis-vertical" className="h-5 w-5" />
          </button>
        )}
      />
    </div>
  );
}

/**
 * The photo, which is also the link to the event or the club. Square: iOS's is 400 pt tall at full
 * phone width, which is about square there, and a fixed height would crop differently in every
 * column of the desktop grid. An entity with no photo keeps the frame, as iOS does.
 */
export function FeedCardPhoto({ href, image, label }: { href: string; image: string | null; label: string }) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="group block aspect-square w-full overflow-hidden bg-fill-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus"
    >
      {image !== null && (
        // eslint-disable-next-line @next/next/no-img-element -- photos come straight from S3; next/image would proxy every feed photo through our server
        <img
          src={image}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover object-center transition-transform motion-safe:group-hover:scale-105"
        />
      )}
    </Link>
  );
}

/** The row of round buttons under the photo. */
export function FeedCardActions({ children }: { children: ReactNode }) {
  return <div className="flex items-center gap-2 px-3 py-2.5">{children}</div>;
}

const BUTTON =
  "inline-flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus";
const QUIET = "bg-fill text-fg-soft hover:bg-fill-hover hover:text-fg";
/** iOS fills the glyph; the web fills the button, which reads the same and needs no second icon set. */
const ACTIVE = "bg-primary text-on-primary hover:bg-primary-hover";

/** One round button: join, share, save. */
export function FeedCardAction({
  icon,
  label,
  active = false,
  filled = false,
  busy = false,
  onClick,
}: {
  icon: IconName;
  label: string;
  active?: boolean;
  /** Fills the glyph itself as well (the saved bookmark). */
  filled?: boolean;
  busy?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-busy={busy || undefined}
      onClick={onClick}
      className={`${BUTTON} ${active ? ACTIVE : QUIET}`}
    >
      {busy ? <Spinner className="h-5 w-5" /> : <Icon name={icon} className="h-5 w-5" filled={filled} />}
    </button>
  );
}

/** The directions button: a link out to a map, or a dead grey icon when the place is withheld. */
export function FeedCardDirections({ href, disabled }: { href: string | null; disabled: boolean }) {
  if (disabled || href === null) {
    return (
      <button
        type="button"
        disabled
        aria-label="Directions: join this event to see where it is"
        className={`${BUTTON} bg-fill text-fg-ghost`}
      >
        <Icon name="map-pin" className="h-5 w-5" />
      </button>
    );
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Directions"
      className={`${BUTTON} ${QUIET}`}
    >
      <Icon name="map-pin" className="h-5 w-5" />
    </a>
  );
}

/** A round button that is really a link (the owner's own club). */
export function FeedCardActionLink({ href, icon, label }: { href: string; icon: IconName; label: string }) {
  return (
    <Link href={href} aria-label={label} className={`${BUTTON} ${QUIET}`}>
      <Icon name={icon} className="h-5 w-5" />
    </Link>
  );
}

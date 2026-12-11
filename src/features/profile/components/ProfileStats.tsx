"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Skeleton } from "~/components/ui/Skeleton";
import { Icon } from "~/components/ui/Icon";
import type { MeStatsResponse } from "~/lib/app-api/types/users";
import { formatBigNumbers } from "~/lib/format/numbers";
import { userPath } from "~/lib/links/urls";
import { mutualsLabel, noShowTone } from "../logic/friendship";

/** The tone the no-shows count is drawn in (`ProfileView.swift:115-116`). */
const NO_SHOW_CLASS = {
  muted: "text-fg-muted",
  warn: "text-amber-300",
  danger: "text-red-300",
} as const;

const CELL =
  "flex flex-1 flex-col items-center gap-0.5 rounded-xl px-2 py-2 transition-colors hover:bg-glass focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus";

/** `value` is null while the number is still loading, and "" when its read failed. */
function Cell({
  href,
  value,
  title,
  children,
}: {
  href: string;
  value: string | null;
  title: string;
  children?: ReactNode;
}) {
  return (
    <Link href={href} className={CELL}>
      {value === null ? <Skeleton className="h-6 w-10" /> : <span className="text-lg font-bold text-fg">{value}</span>}
      <span className="text-xs font-semibold text-fg-muted">{title}</span>
      {children}
    </Link>
  );
}

/**
 * The Events cell when the owner keeps their events for friends (ticket 1.9).
 *
 * iOS shakes the cell and floats a toast for two and a half seconds
 * (`UserProfileView.swift:974-1005`). Here it is a button that says the same thing and leaves it on
 * screen: there is no haptic on the web, a shaking control is a poor pointer target, and a message
 * that disappears on a timer is one a screen reader may never finish. `aria-live` announces it.
 */
function LockedEventsCell({ value, message }: { value: string; message: string }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="flex flex-1 flex-col items-center">
      <button type="button" onClick={() => setShown(true)} className={`${CELL} w-full`} aria-describedby="events-locked">
        <span className="flex items-center gap-1 text-lg font-bold text-fg">
          {value}
          <Icon name="lock-closed" className="h-3.5 w-3.5 text-fg-faint" />
        </span>
        <span className="text-xs font-semibold text-fg-muted">Events</span>
      </button>
      <span id="events-locked" aria-live="polite" className="px-1 text-center text-xs text-fg-faint">
        {shown ? message : ""}
      </span>
    </div>
  );
}

/**
 * Friends, Events, and Likes with the no-shows line under it: three cells, three destinations, as
 * iOS has them (`ProfileView.swift:95-122`, where Likes and no-shows share the reviews link).
 *
 * `friendsCount` comes with the profile and `stats.friends` corrects it (SPEC rule 5); the other
 * numbers wait for `stats`, and show their skeleton until it lands. If that read fails the numbers
 * stay out — the cells are still links, as iOS leaves them.
 *
 * `mutuals` and `lockedEvents` are only ever set on somebody else's profile (ticket 1.9): your own
 * has no mutual friends with you and nothing to hide from you.
 */
export function ProfileStats({
  userId,
  friendsCount,
  eventsCount,
  stats,
  statsPending,
  mutuals = null,
  lockedEvents = null,
}: {
  userId: string;
  friendsCount: number;
  eventsCount: number;
  stats: MeStatsResponse | null;
  statsPending: boolean;
  mutuals?: number | null;
  /** The message to show when the count is pressed. Null when the events are not hidden. */
  lockedEvents?: string | null;
}) {
  const likes = stats ? formatBigNumbers(stats.likes) : statsPending ? null : "";
  const mutualLine = mutuals === null ? null : mutualsLabel(mutuals);
  return (
    <div className="mt-4 flex items-start">
      <Cell href={`${userPath(userId)}/friends`} value={formatBigNumbers(stats?.friends ?? friendsCount)} title="Friends">
        {mutualLine && <span className="text-xs text-fg-faint">{mutualLine}</span>}
      </Cell>
      <span aria-hidden className="mt-2 h-12 w-px shrink-0 bg-hairline" />
      {lockedEvents === null ? (
        <Cell href={`${userPath(userId)}/events`} value={formatBigNumbers(eventsCount)} title="Events" />
      ) : (
        <LockedEventsCell value={formatBigNumbers(eventsCount)} message={lockedEvents} />
      )}
      <span aria-hidden className="mt-2 h-12 w-px shrink-0 bg-hairline" />
      <Cell href={`${userPath(userId)}/reviews`} value={likes} title="Likes">
        {stats && <span className={`text-xs ${NO_SHOW_CLASS[noShowTone(stats.noShows)]}`}>{stats.noShows} no shows</span>}
      </Cell>
    </div>
  );
}

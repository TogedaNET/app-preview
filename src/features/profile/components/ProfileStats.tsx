import Link from "next/link";
import type { ReactNode } from "react";
import { Skeleton } from "~/components/ui/Skeleton";
import type { MeStatsResponse } from "~/lib/app-api/types/users";
import { formatBigNumbers } from "~/lib/format/numbers";
import { userPath } from "~/lib/links/urls";

/** Under 5 is grey, 5 to 9 amber, 10 or more red (`ProfileView.swift:115-116`). */
function noShowTone(count: number): string {
  if (count < 5) return "text-fg-muted";
  return count < 10 ? "text-amber-300" : "text-red-300";
}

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
 * Friends, Events, and Likes with the no-shows line under it: three cells, three destinations, as
 * iOS has them (`ProfileView.swift:95-122`, where Likes and no-shows share the reviews link).
 *
 * `friendsCount` comes with the profile and `stats.friends` corrects it (SPEC rule 5); the other
 * numbers wait for `stats`, and show their skeleton until it lands. If that read fails the numbers
 * stay out — the cells are still links, as iOS leaves them.
 */
export function ProfileStats({
  userId,
  friendsCount,
  eventsCount,
  stats,
  statsPending,
}: {
  userId: string;
  friendsCount: number;
  eventsCount: number;
  stats: MeStatsResponse | null;
  statsPending: boolean;
}) {
  const likes = stats ? formatBigNumbers(stats.likes) : statsPending ? null : "";
  return (
    <div className="mt-4 flex items-start">
      <Cell href={`${userPath(userId)}/friends`} value={formatBigNumbers(stats?.friends ?? friendsCount)} title="Friends" />
      <span aria-hidden className="mt-2 h-12 w-px shrink-0 bg-hairline" />
      <Cell href={`${userPath(userId)}/events`} value={formatBigNumbers(eventsCount)} title="Events" />
      <span aria-hidden className="mt-2 h-12 w-px shrink-0 bg-hairline" />
      <Cell href={`${userPath(userId)}/reviews`} value={likes} title="Likes">
        {stats && <span className={`text-xs ${noShowTone(stats.noShows)}`}>{stats.noShows} no shows</span>}
      </Cell>
    </div>
  );
}

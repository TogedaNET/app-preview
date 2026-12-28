"use client";

import Link from "next/link";
import { Button } from "~/components/ui/Button";
import { EmptyState } from "~/components/ui/EmptyState";
import { Icon } from "~/components/ui/Icon";
import { Pill } from "~/components/ui/Pill";
import { Skeleton } from "~/components/ui/Skeleton";
import { clubPath } from "~/lib/links/urls";
import type { MyMembership } from "~/lib/app-api/types/users";
import { useMyMemberships } from "../hooks/useMyMemberships";
import { membershipStatus } from "../logic/memberships";

/** iOS `skeletonBody`: six rows. */
function Rows({ count }: { count: number }) {
  return (
    <ul className="flex flex-col gap-3" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="flex items-center gap-3 rounded-2xl border border-hairline bg-glass px-3.5 py-3">
          <Skeleton className="h-14 w-14 rounded-xl" />
          <div className="flex-1">
            <Skeleton className="h-3.5 w-35 rounded-full" />
            <Skeleton className="mt-1.5 h-3 w-22 rounded-full" />
          </div>
          <Skeleton className="h-5.5 w-14 rounded-full" />
        </li>
      ))}
    </ul>
  );
}

function MembershipRow({ row }: { row: MyMembership }) {
  const status = membershipStatus(row);
  return (
    <li>
      <Link
        // iOS loads the whole club before it can push the tier manager, so its row has a spinner and
        // can fail with "Couldn't open this club."; here the manager is an address, and
        // `ClubMembershipProvider` opens it from `?tiers=1`. A link cannot fail halfway.
        href={`${clubPath(row.clubId)}?tiers=1`}
        className="flex items-center gap-3 rounded-2xl border border-hairline bg-glass px-3.5 py-3 hover:bg-fill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus motion-safe:transition-colors"
      >
        {row.clubImage ? (
          <img
            src={row.clubImage}
            alt=""
            width={56}
            height={56}
            loading="lazy"
            decoding="async"
            className="h-14 w-14 shrink-0 rounded-xl bg-fill-strong object-cover"
          />
        ) : (
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-hairline bg-fill-strong">
            <Icon name="users" className="h-5 w-5 text-fg-muted" />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-fg">{row.clubTitle}</span>
          <span className="mt-0.5 block truncate text-xs text-fg-muted">{row.tierName}</span>
        </span>
        <Pill tone={status.tone}>{status.text}</Pill>
        <Icon name="chevron-right" className="h-3.5 w-3.5 shrink-0 text-fg-muted" strokeWidth={2.5} />
      </Link>
    </li>
  );
}

/**
 * My Memberships (iOS `MyMembershipsView`): the signed-in person's club subscriptions with the
 * status of each, 30 to a page. A row opens that club's tier manager, which is where every action
 * lives — on iOS too, this screen only reads.
 */
export function MembershipsList() {
  const list = useMyMemberships();

  if (!list.hasLoaded) return <Rows count={6} />;

  // iOS's `appendPage` and `refresh` both swallow their error and leave the state, so a dropped
  // connection there reads as "No memberships yet" — telling the person they belong to no clubs.
  if (list.loadFailed) {
    return (
      <EmptyState
        icon="exclamation-circle"
        title="Couldn't load your memberships"
        message="Check your connection and try again."
        action={
          <Button variant="secondary" onClick={() => void list.refresh()}>
            Try again
          </Button>
        }
      />
    );
  }

  if (list.items.length === 0) {
    return (
      <EmptyState
        icon="user-group"
        title="No memberships yet"
        message="Clubs you've joined will show up here so you can manage your tier and subscription."
      />
    );
  }

  return (
    <>
      <ul className="flex flex-col gap-3">
        {list.items.map((row) => (
          <MembershipRow key={row.id} row={row} />
        ))}
      </ul>

      {!list.lastPage && (
        <div className="pt-4">
          <Button
            variant="secondary"
            fullWidth
            loading={list.isLoadingPage}
            loadingLabel="Loading…"
            onClick={() => void list.loadNextPage()}
          >
            {list.pageLoadFailed ? "Try again" : "Load more"}
          </Button>
        </div>
      )}
    </>
  );
}

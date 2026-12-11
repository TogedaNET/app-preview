"use client";

import { useQuery } from "@tanstack/react-query";
import { Button } from "~/components/ui/Button";
import { EmptyState } from "~/components/ui/EmptyState";
import { Skeleton } from "~/components/ui/Skeleton";
import { ClubCard } from "~/features/feed/components/ClubCard";
import { EventCard } from "~/features/feed/components/EventCard";
import { meQuery } from "~/lib/query/users";
import type { PagedListState } from "~/lib/query/paged-list";
import type { ClubCardData, EventCardData } from "~/lib/app-api/types/users";
import { useUserClubs, useUserEvents } from "../hooks/useUserLists";

const GRID = "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3";

/**
 * All of somebody's events or clubs (iOS `AllUserEventsView`, `AllUserGroupsView`), reached from
 * the profile's Events count and the two strips' View All.
 *
 * Two components rather than one with a `kind`, because a hook cannot be called conditionally: a
 * single component would have to call both hooks and throw one away, which fetched the other list
 * too — an extra profile read and list read per page, a 403 collected for a list nobody asked for,
 * and double the rate-limit spend. SPEC rule 18 says a hidden list is not requested at all.
 */
export function UserList({ userId, kind }: { userId: string; kind: "events" | "clubs" }) {
  return kind === "events" ? <EventsList userId={userId} /> : <ClubsList userId={userId} />;
}

function EventsList({ userId }: { userId: string }) {
  const list = useUserEvents(userId);
  const me = useQuery(meQuery());
  return (
    <Shell
      list={list}
      refusedTitle="These events are private"
      failedTitle="Couldn't load their events"
      emptyTitle="No events yet"
      emptyIcon="calendar"
      lastPageLabel="No more posts"
    >
      {list.items.map((event) => (
        <li key={event.id}>
          <EventCard event={event} viewerId={me.data?.id ?? ""} />
        </li>
      ))}
    </Shell>
  );
}

function ClubsList({ userId }: { userId: string }) {
  const list = useUserClubs(userId);
  return (
    <Shell
      list={list}
      refusedTitle="These clubs are private"
      failedTitle="Couldn't load their clubs"
      emptyTitle="No clubs yet"
      emptyIcon="user-group"
      lastPageLabel="No more clubs"
    >
      {list.items.map((club) => (
        <li key={club.id}>
          <ClubCard club={club} />
        </li>
      ))}
    </Shell>
  );
}

/**
 * The states both lists share. A refusal and a failure are told apart by the status, because they
 * are different facts: 403 is the owner's privacy setting, anything else is our problem and gets a
 * retry. Saying "private" after a dropped connection would invent a setting they may not have.
 */
function Shell<T extends EventCardData | ClubCardData>({
  list,
  refusedTitle,
  failedTitle,
  emptyTitle,
  emptyIcon,
  lastPageLabel,
  children,
}: {
  list: PagedListState<T> & { loadNextPage: () => Promise<void>; refresh: () => Promise<void> };
  refusedTitle: string;
  failedTitle: string;
  emptyTitle: string;
  emptyIcon: "calendar" | "user-group";
  lastPageLabel: string;
  children: React.ReactNode;
}) {
  if (!list.hasLoaded) {
    return (
      <div className={GRID} aria-hidden>
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="aspect-2/3 w-full rounded-2xl" />
        ))}
      </div>
    );
  }

  if (list.loadFailed) {
    return list.failedStatus === 403 ? (
      <EmptyState icon="lock-closed" title={refusedTitle} message="Only friends can see this." />
    ) : (
      <EmptyState
        icon="exclamation-circle"
        title={failedTitle}
        message="Check your connection and try again."
        action={
          <Button variant="secondary" onClick={() => void list.refresh()}>
            Try again
          </Button>
        }
      />
    );
  }

  if (list.items.length === 0) return <EmptyState icon={emptyIcon} title={emptyTitle} />;

  return (
    <>
      <ul className={GRID}>{children}</ul>

      {list.lastPage ? (
        <p className="mt-4 border-t border-hairline pt-4 text-center text-sm font-semibold text-fg-muted">
          {lastPageLabel}
        </p>
      ) : (
        <div className="mt-4">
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

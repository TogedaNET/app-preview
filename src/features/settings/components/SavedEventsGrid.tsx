"use client";

import { Button } from "~/components/ui/Button";
import { EmptyState } from "~/components/ui/EmptyState";
import { Skeleton } from "~/components/ui/Skeleton";
import { useSavedEvents } from "../hooks/useSavedEvents";
import { SavedEventTile } from "./SavedEventTile";

const GRID = "grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4";

/**
 * Saved Events (iOS `BookmarkedEventsView.swift`): a grid of tiles, two columns wide on a phone as
 * iOS's `LazyVGrid` is, widening with the viewport.
 *
 * Its states are iOS's: tiles-shaped skeletons while page 0 loads, "No saved events yet" when there
 * are none, "No more posts" under the last page, and Load more becoming a retry after a failed one.
 */
export function SavedEventsGrid() {
  const list = useSavedEvents();

  if (!list.hasLoaded) {
    return (
      <div className={GRID} aria-hidden>
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="aspect-2/3 w-full rounded-2xl" />
        ))}
      </div>
    );
  }

  // iOS shows its empty state when the load fails; a failure gets its own state here.
  if (list.loadFailed) {
    return (
      <EmptyState
        icon="exclamation-circle"
        title="Couldn't load your saved events"
        message="Check your connection and try again."
        action={
          <Button variant="secondary" onClick={() => void list.refresh()}>
            Try again
          </Button>
        }
      />
    );
  }

  if (list.items.length === 0) return <EmptyState icon="bookmark" title="No saved events yet" />;

  return (
    <>
      <ul className={GRID}>
        {list.items.map((event) => (
          <li key={event.id}>
            <SavedEventTile event={event} />
          </li>
        ))}
      </ul>

      {list.lastPage ? (
        <p className="border-t border-hairline pt-4 text-center text-sm font-semibold text-fg-muted">No more posts</p>
      ) : (
        <Button
          variant="secondary"
          fullWidth
          loading={list.isLoadingPage}
          loadingLabel="Loading…"
          onClick={() => void list.loadNextPage()}
        >
          {list.pageLoadFailed ? "Try again" : "Load more"}
        </Button>
      )}
    </>
  );
}

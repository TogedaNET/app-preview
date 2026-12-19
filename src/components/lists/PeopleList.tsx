"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { Button } from "~/components/ui/Button";
import { EmptyState } from "~/components/ui/EmptyState";
import type { IconName } from "~/components/ui/Icon";
import type { PagedListState } from "~/lib/query/paged-list";
import { PersonRowSkeleton, type RowSkeletonStyle } from "./PersonRowSkeleton";

export type PagedList<T> = PagedListState<T> & {
  loadNextPage: () => Promise<void>;
  refresh: () => Promise<void>;
};

/**
 * A paged list of people (iOS's `List` plus `ListLoadingButton`): the skeleton on the first load,
 * the rows, and Load more at the bottom — which an `IntersectionObserver` also triggers, as iOS's
 * button loads itself `onAppear`. A page that failed stops the observer and turns the button into a
 * manual retry, because a list that keeps retrying by itself never tells you it is stuck.
 *
 * A failed **first** page gets its own state with a Try again. iOS conflates it with "nobody here":
 * `UsersListView`'s `catch` only prints, so a failed load reads as "No participants yet".
 */
export function PeopleList<T>({
  list,
  skeleton = "row",
  emptyIcon,
  emptyTitle,
  emptyMessage,
  failedTitle,
  children,
}: {
  list: PagedList<T>;
  skeleton?: RowSkeletonStyle;
  emptyIcon: IconName;
  emptyTitle: string;
  emptyMessage?: string;
  /** What the first page's failure says, e.g. "Couldn't load the participants". */
  failedTitle: string;
  /** The rows: one `<li>` per item. */
  children: ReactNode;
}) {
  const sentinel = useRef<HTMLDivElement>(null);
  const canLoadMore = list.hasLoaded && !list.lastPage && !list.pageLoadFailed;

  useEffect(() => {
    const target = sentinel.current;
    if (!target || !canLoadMore) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) void list.loadNextPage();
    });
    observer.observe(target);
    return () => observer.disconnect();
    // `list` is a fresh object on every render; the flags above are what decides.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canLoadMore, list.items.length]);

  if (!list.hasLoaded) return <PersonRowSkeleton style={skeleton} />;

  if (list.loadFailed) {
    return (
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

  if (list.items.length === 0) {
    return <EmptyState icon={emptyIcon} title={emptyTitle} message={emptyMessage} />;
  }

  return (
    <>
      <ul className="space-y-1">{children}</ul>

      {!list.lastPage && (
        <div className="pt-4">
          <div ref={sentinel} aria-hidden className="h-px" />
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

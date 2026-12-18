"use client";

import { type ReactNode, useCallback, useEffect, useRef } from "react";
import { Button } from "~/components/ui/Button";
import type { PagedListState } from "~/lib/query/paged-list";

/** iOS asks for the next page when the row seven from the end appears (`PostsViewModel.swift:225`). */
const ROWS_BEFORE_END = 7;

export type InfiniteListSource<T> = PagedListState<T> & {
  loadNextPage: () => Promise<void>;
  refresh: () => Promise<void>;
};

/**
 * A list that loads page by page, with every one of its states (ARCHITECTURE §10): the skeleton
 * while the first page loads, the empty state, the failed state with its retry, the rows, and
 * either "No more …" or a Load more that doubles as the retry for a failed page.
 *
 * The next page starts when the row seven from the end comes into view, as iOS's feeds do. The
 * button is there as well, because an observer is no use to a keyboard.
 */
export function InfiniteList<T>({
  list,
  renderItem,
  itemKey,
  skeleton,
  empty,
  failed,
  lastPageLabel,
  label,
  className = "",
  itemClassName = "",
}: {
  list: InfiniteListSource<T>;
  renderItem: (item: T) => ReactNode;
  itemKey: (item: T) => string;
  /** Drawn in the real layout while the first page loads. */
  skeleton: ReactNode;
  empty: ReactNode;
  /** The first page failed: never the empty state, which would read as "there is nothing here". */
  failed: ReactNode;
  /** "No more posts" / "No more clubs", under the last page. */
  lastPageLabel: string;
  /** What the list is, for screen readers. */
  label: string;
  className?: string;
  itemClassName?: string;
}) {
  const load = useRef(list.loadNextPage);
  load.current = list.loadNextPage;
  const canLoad = !list.lastPage && !list.isLoadingPage && !list.pageLoadFailed;
  const canLoadRef = useRef(canLoad);
  canLoadRef.current = canLoad;

  const observer = useRef<IntersectionObserver | null>(null);
  const watched = useRef(new Map<string, Element>());

  /**
   * Watches two places: whichever row is now seven from the end, and the end of the list itself.
   *
   * The row is iOS's rule and starts the next page while there is still something to read. The end
   * is what catches a jump — End, a restored scroll position — which can take the trigger row from
   * below the window to above it without it ever being on screen, and an observer only reports what
   * it sees. React calls these again when the element changes, which is exactly when a new page has
   * arrived, so a short page keeps filling the window.
   */
  // One function, made once: a ref callback that changed between renders would detach and reattach
  // the observer on every render, and each reattach reports what it sees — which, at the end of the
  // list, is another page, forever.
  const register = useRef((key: string, node: Element | null) => {
    const previous = watched.current.get(key);
    if (previous) observer.current?.unobserve(previous);
    watched.current.delete(key);
    if (node === null) return;
    observer.current ??= new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting) && canLoadRef.current) void load.current();
      },
      // A little before the end, so the page is on its way before the reader gets there.
      { rootMargin: "0px 0px 600px 0px" },
    );
    observer.current.observe(node);
    watched.current.set(key, node);
  }).current;

  const watchTrigger = useCallback((node: HTMLLIElement | null) => register("trigger", node), [register]);
  const watchEnd = useCallback((node: HTMLDivElement | null) => register("end", node), [register]);

  useEffect(() => {
    const live = observer;
    return () => live.current?.disconnect();
  }, []);

  if (!list.hasLoaded) return <>{skeleton}</>;
  if (list.loadFailed) return <>{failed}</>;
  if (list.items.length === 0) return <>{empty}</>;

  const triggerIndex = Math.max(0, list.items.length - ROWS_BEFORE_END);

  return (
    <>
      <ul className={className} aria-label={label}>
        {list.items.map((item, index) => (
          <li
            key={itemKey(item)}
            className={itemClassName}
            ref={index === triggerIndex ? watchTrigger : undefined}
          >
            {renderItem(item)}
          </li>
        ))}
      </ul>

      <div ref={watchEnd} aria-hidden />

      <div className="mt-4" aria-live="polite">
        {list.lastPage ? (
          <p className="border-t border-hairline pt-4 text-center text-sm font-semibold text-fg-muted">
            {lastPageLabel}
          </p>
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
      </div>
    </>
  );
}

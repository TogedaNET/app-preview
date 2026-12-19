"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "~/lib/session/SessionProvider";
import {
  applyFilters,
  type AppliedFeedFilters,
  defaultFilters,
  type FeedKind,
  type FeedFilters,
  savedFilters,
} from "../logic/filters";

export type FeedFiltersValue = {
  /**
   * The remembered filters have been read. The feeds hold their first request until then —
   * otherwise page 0 would be fetched with the defaults and thrown away the moment the saved
   * filters arrived (SPEC rule 11).
   */
  ready: boolean;
  events: AppliedFeedFilters;
  clubs: AppliedFeedFilters;
  /** Submit: the draft becomes this feed's filters and its window is fixed at this moment. */
  apply: (kind: FeedKind, filters: FeedFilters) => void;
};

/**
 * What each feed is filtered by (iOS keeps it on `PostsViewModel` / `ClubsViewModel`, each seeded
 * from `FeedFilterStore` in its `init`). One hook rather than a context: only Home reads it, and the
 * sheet is its child.
 *
 * Reading `localStorage` cannot happen while the page renders on the server, so it happens on
 * mount — and again whenever the signed-in person changes, because the store is emptied then.
 */
export function useFeedFilters(): FeedFiltersValue {
  const { key } = useSession();
  const [ready, setReady] = useState(false);
  const [events, setEvents] = useState<AppliedFeedFilters>(() =>
    applyFilters("events", defaultFilters(), new Date()),
  );
  const [clubs, setClubs] = useState<AppliedFeedFilters>(() =>
    applyFilters("clubs", defaultFilters(), new Date()),
  );

  useEffect(() => {
    const now = new Date();
    setEvents(applyFilters("events", savedFilters("events", now) ?? defaultFilters(), now));
    setClubs(applyFilters("clubs", savedFilters("clubs", now) ?? defaultFilters(), now));
    setReady(true);
  }, [key]);

  const apply = useCallback((kind: FeedKind, filters: FeedFilters) => {
    const applied = applyFilters(kind, filters, new Date());
    if (kind === "events") setEvents(applied);
    else setClubs(applied);
  }, []);

  return useMemo(() => ({ ready, events, clubs, apply }), [ready, events, clubs, apply]);
}

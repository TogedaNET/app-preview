"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { mapApi, type MapRegion } from "~/lib/app-api/map";
import type { MapEvent } from "~/lib/app-api/types/map";
import { fetchPlan, regionToFetch } from "../logic/plan";
import { MapTileCache } from "../logic/tile-cache";
import { tileId } from "../logic/tiles";

/** iOS's `settleDebounce`: only the request waits, so a pinch-and-pan burst fetches once. */
const SETTLE_MS = 600;

export type MapEventsState = {
  /** Every event the cache holds. A new array whenever the set changes, so the pins redraw. */
  events: MapEvent[];
  /** The region the camera last stopped on, or null before the map has settled once. */
  region: MapRegion | null;
  loading: boolean;
  /** The last run gave up on a request. Pins already fetched stay on the map. */
  failed: boolean;
  /** The camera has stopped here. */
  settle: (region: MapRegion) => void;
  /** Refetch what is on screen, fresh or not (iOS `refresh`). */
  refresh: () => void;
  /** Try the tiles this region still needs again, after a failure. */
  retry: () => void;
};

/**
 * The map's data layer: the tile cache, the settle debounce and the paging loop, ported from iOS
 * `MapViewModel` (cameraSettled, fetchTiles, commit, finishTile).
 */
export function useMapEvents(): MapEventsState {
  const [events, setEvents] = useState<MapEvent[]>([]);
  const [region, setRegion] = useState<MapRegion | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const cacheRef = useRef<MapTileCache | null>(null);
  cacheRef.current ??= new MapTileCache();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abort = useRef<AbortController | null>(null);
  /** Which run owns the cache: a newer settle makes every older run drop what it was doing. */
  const generation = useRef(0);
  const current = useRef<MapRegion | null>(null);

  const run = useCallback(async (target: MapRegion, force: boolean) => {
    const cache = cacheRef.current;
    if (!cache) return;
    const plan = fetchPlan(target, cache, force);

    // Before the early return: an older run is for an older camera, so it must stop even when
    // this one needs nothing, or it finishes and evicts against the region the user has left.
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    const mine = ++generation.current;
    const stale = () => generation.current !== mine;
    // A region that needs nothing has loaded, so it clears the failure the last one left.
    setFailed(false);

    if (plan.needed.length === 0) {
      setLoading(false);
      return;
    }

    const visible = new Set(plan.keys.map(tileId));
    setLoading(true);

    for (const key of plan.needed) {
      const tileArea = regionToFetch(plan, key);
      const resumed = cache.partial(key);
      const ids = new Set(resumed?.ids ?? []);
      let page = resumed?.nextPage ?? 0;
      let lastPage = false;
      let gaveUp = false;

      while (page < plan.pageCap) {
        if (stale()) return;
        try {
          const answer = await mapApi.events({ region: tileArea, page, size: plan.pageSize }, controller.signal);
          if (stale()) return;
          if (!answer.ok) {
            gaveUp = true;
            break;
          }
          for (const event of answer.data.events) ids.add(event.id);
          if (cache.insert(answer.data.events).length > 0) setEvents(cache.events);
          if (answer.data.lastPage) {
            lastPage = true;
            break;
          }
          page += 1;
          cache.recordPage(key, page, ids);
        } catch {
          // An aborted request is a newer settle, not a failure.
          if (stale()) return;
          gaveUp = true;
          break;
        }
      }

      if (gaveUp) {
        // The tile stays unmarked, so the next settle retries it (iOS breaks the whole tile loop).
        setFailed(true);
        setLoading(false);
        return;
      }
      if (stale()) return;
      const left = cache.completeTile(key, ids, lastPage);
      const evicted = cache.evictIfNeeded(visible);
      if (left.length + evicted.length > 0) setEvents(cache.events);
    }

    if (!stale()) setLoading(false);
  }, []);

  const settle = useCallback(
    (next: MapRegion) => {
      setRegion(next);
      current.current = next;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void run(next, false), SETTLE_MS);
    },
    [run],
  );

  const refresh = useCallback(() => {
    if (current.current) void run(current.current, true);
  }, [run]);

  const retry = useCallback(() => {
    if (current.current) void run(current.current, false);
  }, [run]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      // The bump first: otherwise the pending request's abort reads as a failed fetch.
      generation.current += 1;
      abort.current?.abort();
    },
    [],
  );

  return { events, region, loading, failed, settle, refresh, retry };
}

// The map's data layer, ported from iOS `MapTileCache`: which tiles have been fetched, how fresh
// they are, and the events they hold. It turns free panning into a small, bounded number of calls.
//
// Not a TanStack Query cache: it has its own TTL, eviction by *event* count, cross-tile
// deduplication and page resume, none of which query options can express (see the slice's README).
import type { MapEvent } from "~/lib/app-api/types/map";
import { MIN_ZOOM, type TileKey, tileId } from "./tiles";

/** How long a fetched tile is trusted (iOS `ttl`). */
export const TTL_MS = 180_000;

/** The ceiling on remembered events, over which off-screen tiles are dropped (iOS `maxPosts`). */
export const MAX_EVENTS = 400;

type Tile = {
  fetchedAt: number;
  lastVisibleAt: number;
  eventIds: Set<string>;
  /** The paging ended on `lastPage`, so the tile holds every event in its bounds. */
  complete: boolean;
};

/** Where an interrupted tile's paging stopped, so a later fetch resumes instead of restarting. */
export type TilePartial = { nextPage: number; ids: Set<string>; updatedAt: number };

export class MapTileCache {
  private readonly tiles = new Map<string, Tile & { key: TileKey }>();
  private readonly partials = new Map<string, TilePartial>();
  private readonly byId = new Map<string, MapEvent>();

  /** The clock, so a test can age the cache without waiting three minutes. */
  constructor(private readonly now: () => number = Date.now) {}

  /** Every event the cache holds, in insertion order. */
  get events(): MapEvent[] {
    return [...this.byId.values()];
  }

  get size(): number {
    return this.byId.size;
  }

  event(id: string): MapEvent | undefined {
    return this.byId.get(id);
  }

  isFresh(key: TileKey): boolean {
    const tile = this.tiles.get(tileId(key));
    return tile !== undefined && this.now() - tile.fetchedAt < TTL_MS;
  }

  /**
   * True when a fresh ancestor finished on `lastPage`: its data already holds every event in this
   * tile's bounds, so the tile can be skipped. Buckets step by two, so each hop quarters the
   * coordinates (iOS `coveredByCompleteAncestor`).
   */
  coveredByCompleteAncestor(key: TileKey): boolean {
    let z = key.z - 2;
    let x = Math.floor(key.x / 4);
    let y = Math.floor(key.y / 4);
    while (z >= MIN_ZOOM) {
      const tile = this.tiles.get(tileId({ z, x, y }));
      if (tile?.complete === true && this.now() - tile.fetchedAt < TTL_MS) return true;
      z -= 2;
      x = Math.floor(x / 4);
      y = Math.floor(y / 4);
    }
    return false;
  }

  /** Marks tiles as on screen now, which is what eviction spares and sorts by. */
  touch(keys: readonly TileKey[]): void {
    const now = this.now();
    for (const key of keys) {
      const tile = this.tiles.get(tileId(key));
      if (tile) tile.lastVisibleAt = now;
    }
  }

  /**
   * A stale partial reads as absent: by then the server's page listing has likely shifted, and
   * resuming mid-way would skip events (iOS `partial(for:)`).
   */
  partial(key: TileKey): TilePartial | null {
    const partial = this.partials.get(tileId(key));
    if (!partial || this.now() - partial.updatedAt >= TTL_MS) return null;
    return partial;
  }

  recordPage(key: TileKey, nextPage: number, ids: Set<string>): void {
    this.partials.set(tileId(key), { nextPage, ids: new Set(ids), updatedAt: this.now() });
  }

  clearPartials(keys: readonly TileKey[]): void {
    for (const key of keys) this.partials.delete(tileId(key));
  }

  /** Stores the events it has not seen, and returns only those: the pins to add to the map. */
  insert(events: readonly MapEvent[]): MapEvent[] {
    const added: MapEvent[] = [];
    for (const event of events) {
      if (this.byId.has(event.id)) continue;
      this.byId.set(event.id, event);
      added.push(event);
    }
    return added;
  }

  /**
   * Marks a tile freshly fetched, and returns the ids of events that have left it server-side
   * (deleted or ended) — the pins to remove (iOS `completeTile`).
   */
  completeTile(key: TileKey, eventIds: Set<string>, complete: boolean): string[] {
    const id = tileId(key);
    const previous = this.tiles.get(id)?.eventIds ?? new Set<string>();
    const now = this.now();
    this.tiles.set(id, { key, fetchedAt: now, lastVisibleAt: now, eventIds: new Set(eventIds), complete });
    this.partials.delete(id);
    return this.removeOrphans([...previous].filter((eventId) => !eventIds.has(eventId)));
  }

  /**
   * Drops least-recently-visible off-screen tiles until the event count fits, and returns the ids
   * to remove from the map. Stops when every remaining tile is on screen (iOS `evictIfNeeded`).
   */
  evictIfNeeded(visible: ReadonlySet<string>): string[] {
    const removed: string[] = [];
    while (this.byId.size > MAX_EVENTS) {
      let candidate: (Tile & { key: TileKey }) | undefined;
      for (const tile of this.tiles.values()) {
        if (visible.has(tileId(tile.key))) continue;
        if (!candidate || tile.lastVisibleAt < candidate.lastVisibleAt) candidate = tile;
      }
      if (!candidate) break;
      this.tiles.delete(tileId(candidate.key));
      removed.push(...this.removeOrphans([...candidate.eventIds]));
    }
    return removed;
  }

  /** An event is forgotten only when no remaining tile still lists it (iOS `removeOrphans`). */
  private removeOrphans(ids: readonly string[]): string[] {
    const removed: string[] = [];
    for (const id of ids) {
      let stillListed = false;
      for (const tile of this.tiles.values()) {
        if (tile.eventIds.has(id)) {
          stillListed = true;
          break;
        }
      }
      if (stillListed) continue;
      if (this.byId.delete(id)) removed.push(id);
    }
    return removed;
  }
}

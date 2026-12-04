import "server-only";
import type { NextRequest } from "next/server";

/** Where hits are counted. Async, so a shared store (Redis, ticket 8.3) fits without touching callers. */
export interface RateLimitStore {
  /** Counts one hit against `key`. False when `max` were already counted in the last `windowMs`; the refused hit isn't counted. */
  hit(key: string, max: number, windowMs: number): Promise<boolean>;
}

/** A sliding window per key, in this instance's memory: it slows abuse but doesn't stop it across instances. */
export function createMemoryStore(now: () => number = Date.now): RateLimitStore {
  const windows = new Map<string, number[]>();
  // Stale keys are swept every 5 minutes.
  const CLEANUP_INTERVAL = 5 * 60 * 1000;
  let lastCleanup = now();

  function cleanup(windowMs: number) {
    const time = now();
    if (time - lastCleanup < CLEANUP_INTERVAL) return;
    lastCleanup = time;
    const cutoff = time - windowMs;
    for (const [key, timestamps] of windows) {
      const live = timestamps.filter((t) => t > cutoff);
      if (live.length === 0) windows.delete(key);
      else windows.set(key, live);
    }
  }

  return {
    async hit(key, max, windowMs) {
      cleanup(windowMs);
      const time = now();
      const live = (windows.get(key) ?? []).filter((t) => t > time - windowMs);
      if (live.length >= max) {
        windows.set(key, live);
        return false;
      }
      live.push(time);
      windows.set(key, live);
      return true;
    },
  };
}

// The one line a shared store replaces.
const store: RateLimitStore = createMemoryStore();

/** Counts one hit against `key` in a sliding window (default one minute). False when over the limit. */
export function hit(key: string, max: number, windowMs = 60_000): Promise<boolean> {
  return store.hit(key, max, windowMs);
}

/** The caller's IP as the proxy reports it (the first `x-forwarded-for` entry). */
export function clientIp(req: NextRequest): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

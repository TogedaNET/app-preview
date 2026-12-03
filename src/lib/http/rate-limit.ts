import "server-only";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

interface SlidingWindow {
  timestamps: number[];
}

const windows = new Map<string, SlidingWindow>();

// Clean up stale entries every 5 minutes
const CLEANUP_INTERVAL = 5 * 60 * 1000;
let lastCleanup = Date.now();

function cleanup(windowMs: number) {
  const now = Date.now();
  if (now - lastCleanup < CLEANUP_INTERVAL) return;
  lastCleanup = now;
  const cutoff = now - windowMs;
  for (const [key, window] of windows) {
    window.timestamps = window.timestamps.filter((t) => t > cutoff);
    if (window.timestamps.length === 0) windows.delete(key);
  }
}

/** The caller's IP as the proxy reports it (the first `x-forwarded-for` entry). */
export function clientIp(req: NextRequest): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

/**
 * Counts one hit against `key` in a sliding window. False when `maxRequests` were already
 * reached in the last `windowMs`; the refused hit isn't counted.
 */
export function hit(key: string, maxRequests: number, windowMs = 60_000): boolean {
  cleanup(windowMs);

  const now = Date.now();
  const cutoff = now - windowMs;

  let window = windows.get(key);
  if (!window) {
    window = { timestamps: [] };
    windows.set(key, window);
  }

  window.timestamps = window.timestamps.filter((t) => t > cutoff);

  if (window.timestamps.length >= maxRequests) return false;

  window.timestamps.push(now);
  return true;
}

/**
 * In-memory sliding-window rate limiter, per IP.
 * Returns a 429 NextResponse if limit is exceeded, or null if allowed.
 */
export function rateLimit(
  req: NextRequest,
  key: string,
  maxRequests: number,
  windowMs = 60_000,
): NextResponse | null {
  if (hit(`${key}:${clientIp(req)}`, maxRequests, windowMs)) return null;
  return NextResponse.json(
    { error: "Too many requests. Please try again later." },
    { status: 429 },
  );
}

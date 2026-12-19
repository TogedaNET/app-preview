// Per-viewer preferences in localStorage, read and written safely (CLAUDE.md § Security):
// harmless things only, every access in try/catch, every read validated by the caller with zod, and
// the whole lot cleared on sign-out.
//
// It lives in lib/ rather than in the feature that stores something, because `SessionProvider` is
// what clears it and may not import a feature (ARCHITECTURE §3).
import type { ZodType, ZodTypeDef } from "zod";

/**
 * Every key this app writes starts with it, so sign-out can clear them all without knowing which
 * features exist. iOS clears the same things one by one in `AuthService.clearSession()`, with the
 * same reason: recents and drafts must not carry over to the next account on this device.
 */
export const VIEWER_KEY_PREFIX = "togeda.";

/** The raw string under `key`, or null when it isn't there or storage is unavailable. */
export function readLocal(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    // Storage disabled (Safari private mode, a blocked third-party context): behave as if empty.
    return null;
  }
}

export function writeLocal(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Disabled, or the quota is full: a preference is not worth failing a click over.
  }
}

export function removeLocal(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // As above.
  }
}

/**
 * What is stored under `key`, parsed as JSON and checked against `schema`; `fallback` when it is
 * missing, unparseable or fails the check. Nothing read back from storage is trusted: a person can
 * edit it, and an old version of the app may have written a different shape.
 */
export function readLocalJson<T>(key: string, schema: ZodType<T, ZodTypeDef, unknown>, fallback: T): T {
  const raw = readLocal(key);
  if (raw === null) return fallback;
  try {
    const result = schema.safeParse(JSON.parse(raw) as unknown);
    return result.success ? result.data : fallback;
  } catch {
    return fallback;
  }
}

export function writeLocalJson(key: string, value: unknown): void {
  try {
    writeLocal(key, JSON.stringify(value));
  } catch {
    // A value that cannot be serialised (a cycle) is a programming error, not a user-facing one.
  }
}

/**
 * Forgets every per-viewer preference. Called on sign-out, so nothing one person kept is shown to
 * the next one who signs in on this device.
 */
export function clearViewerStorage(): void {
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key?.startsWith(VIEWER_KEY_PREFIX)) keys.push(key);
    }
    for (const key of keys) localStorage.removeItem(key);
  } catch {
    // Storage unavailable: there is nothing kept to clear.
  }
}

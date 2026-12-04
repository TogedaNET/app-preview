// The QueryClient and its defaults (ARCHITECTURE §5). One per server request (./server.tsx), one per
// browser tab (QueryProvider), emptied whenever the signed-in person changes: a cache is never shared
// between people.
import { type FetchQueryOptions, QueryClient, type QueryKey } from "@tanstack/react-query";
import { AppApiError } from "~/lib/app-api/errors";

/**
 * Reads retry once on a network error or a 5xx. A 4xx won't fix itself, and a blocked account must
 * not be asked twice. `failureCount` is 0 at the first failure.
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= 1) return false;
  return !(error instanceof AppApiError) || error.status >= 500;
}

/**
 * For reads that belong to an open flow (a sheet's membership, tickets, fees): they refresh only when
 * the flow asks, so nothing moves under the person mid-step.
 */
export const FLOW_READ = { refetchOnWindowFocus: false, refetchOnReconnect: false } as const;

/**
 * A read a flow makes itself: after an action, in a poll, before a sheet opens. Always fresh and one
 * try (the flow has its own retry or poll, as before 0.5). The answer lands in the cache, so whatever
 * shows that key follows.
 *
 * A read of the same key already on its way (a refresh when the tab came back) may have started before
 * the change this read follows, and the cache would hand that answer back: let it land, then ask again.
 *
 * A key a flow reads here while a disabled `useQuery` watches it must not take the abort signal: the
 * read would be cancelled when that reader leaves, as React's development mode does on every mount.
 */
export async function readFresh<T, K extends QueryKey>(client: QueryClient, options: FetchQueryOptions<T, Error, T, K>): Promise<T> {
  if (client.isFetching({ queryKey: options.queryKey, exact: true }) > 0) {
    await client.query({ ...options, staleTime: 0 }).catch(() => undefined);
  }
  return client.query({ ...options, staleTime: 0, retry: false });
}

export function makeQueryClient({ server = false }: { server?: boolean } = {}): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: true,
        // A server prefetch that fails is read again by the browser; don't hold the page for it.
        retry: server ? false : shouldRetry,
      },
      mutations: { retry: false },
    },
  });
}

/**
 * Forgets everything in the cache: requests on their way are cancelled and every answer is dropped.
 * An entry something on screen reads is emptied in place (it stays attached to it, and reloads when
 * its own options say so); the rest is removed.
 */
export function emptyCache(client: QueryClient): void {
  const cache = client.getQueryCache();
  for (const query of cache.getAll()) {
    if (query.getObserversCount() > 0) query.reset();
    else cache.remove(query);
  }
}

/**
 * After a session change, reads again what something still shows and nothing else will: an entry
 * `emptyCache` emptied in place whose reader stayed enabled (signed in, then signed in again, as when
 * the About-you step is saved), now empty and idle. Run after the render that emptied the cache, once
 * the readers have their new options: a read the change turned on has started by itself, and one it
 * turned off is disabled, so neither is asked again here.
 */
export function readEmptiedAgain(client: QueryClient): Promise<void> {
  return client.refetchQueries(
    { type: "active", predicate: (query) => query.state.status === "pending" && query.state.fetchStatus === "idle" },
    { cancelRefetch: false },
  );
}

let tab: { sessionKey: string | null; client: QueryClient } | null = null;

/**
 * The browser tab's client. It stays the same for the tab's life (every `useQuery` keeps the client it
 * started with), and is emptied whenever the session changes (sign-in, sign-out, a 401), before anything
 * reads for the new person. Browser only: on the server this module-level client would be shared
 * between requests (QueryProvider never calls it there).
 */
export function tabQueryClient(sessionKey: string | null): QueryClient {
  if (!tab) {
    tab = { sessionKey, client: makeQueryClient() };
  } else if (tab.sessionKey !== sessionKey) {
    tab.sessionKey = sessionKey;
    emptyCache(tab.client);
  }
  return tab.client;
}

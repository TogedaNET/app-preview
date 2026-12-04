import "server-only";
import { type FetchQueryOptions, HydrationBoundary, type QueryKey, dehydrate } from "@tanstack/react-query";
import { type ReactNode, cache } from "react";
import { makeQueryClient } from "./client";

/**
 * This request's QueryClient. React's cache() scopes it to one server request, so one person's data
 * never reaches another person's page.
 */
export const requestQueryClient = cache(() => makeQueryClient({ server: true }));

/**
 * Reads into this request's cache for the browser to start with. Never throws: what fails here the
 * browser reads again. Use the browser's query options with a server `queryFn`, so the key and the
 * data's shape match.
 */
export async function prefetch<T, K extends QueryKey>(options: FetchQueryOptions<T, Error, T, K>): Promise<void> {
  await requestQueryClient()
    .query(options)
    .catch(() => undefined);
}

/** Hands what this request prefetched to the browser cache of the client components inside. */
export function Prefetched({ children }: { children: ReactNode }) {
  return <HydrationBoundary state={dehydrate(requestQueryClient())}>{children}</HydrationBoundary>;
}

import "server-only";
import createClient, { type Client } from "openapi-fetch";
import { env } from "~/env.js";
import type { paths } from "./generated/schema";
import type { ApiAuth } from "./auth";
import { authMiddleware, loggingMiddleware } from "./middleware";

// Without a timeout, Node's fetch waits minutes on a backend that hangs (iOS uses 50 s per request).
const TIMEOUT_MS = 20_000;

export type ApiClient = Client<paths>;

/** The only place that reads BACKEND_URL. Services build on this; nothing else calls the backend. */
export function createApiClient(auth: ApiAuth): ApiClient {
  const client = createClient<paths>({
    baseUrl: env.BACKEND_URL, // the spec's `servers` is "/", so the base URL must come from here
    cache: "no-store", // same as the old apiFetch; a page that wants caching passes `next: { revalidate }` per call
    fetch: (request) =>
      fetch(request, {
        signal: AbortSignal.any([
          request.signal,
          AbortSignal.timeout(TIMEOUT_MS),
        ]),
      }),
  });
  client.use(authMiddleware(auth), loggingMiddleware);
  return client;
}

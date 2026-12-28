// The off-platform check an author's editor makes through our own route (ticket 5.3).
import { queryOptions } from "@tanstack/react-query";
import { unwrap } from "~/lib/app-api/errors";
import { linksApi } from "~/lib/app-api/links";
import { linkKeys } from "./keys";

/**
 * Which of `links` lead off Togeda, in the same order. A query, unlike `PlaceSearch`'s own requests
 * (ticket 1.4, "a keystroke is not a key"), because a candidate list **is** a key: it changes only
 * when a link in the text does, and the answer cannot go stale within a session.
 */
export const offPlatformCheckQuery = (links: readonly string[]) =>
  queryOptions({
    queryKey: linkKeys.offPlatform(links),
    queryFn: async ({ signal }) => unwrap(await linksApi.checkOffPlatform({ links: [...links] }, signal)).results,
    enabled: links.length > 0,
    staleTime: Infinity,
  });

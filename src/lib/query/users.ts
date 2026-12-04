// The signed-in person's reads, as query options. Here rather than in a feature because the shell
// (components/layout) reads them too.
import { queryOptions } from "@tanstack/react-query";
import { authApi } from "~/lib/app-api/auth";
import { unwrap } from "~/lib/app-api/errors";
import { userKeys } from "./keys";

/**
 * The signed-in person's profile, or null while they have none (`/api/users/me` answers 404
 * `needsProfile`). Enable it only while signed in: the cache is emptied on every session change.
 */
export const meQuery = () =>
  queryOptions({
    queryKey: userKeys.me(),
    queryFn: async ({ signal }) => {
      const res = await authApi.getMe(signal);
      if (!res.ok && res.status === 404) return null;
      return unwrap(res);
    },
  });

import "server-only";
import { cache } from "react";
import { serverApi } from "~/lib/api";

/**
 * Whether the signed-in person has finished onboarding — `GET /users/hasBasicInfo`, the same read
 * iOS makes when it decides where to send someone (`ContentViewModel.validateTokensAndCheckState`).
 *
 * `cache()`d, so the gate in `(main)/layout.tsx` and `/onboarding`'s own check cost one call per
 * request. No `/api` route: nothing here reaches the browser (the browser learns the same thing
 * from `/api/users/me`, which it is allowed to see).
 *
 * **A failed read answers `true`** and the page renders. iOS clears the session after two failed
 * attempts; on the web that would sign people out of pages they can read signed out, so we fail
 * open and the next load tries again (SPEC Rule 32). A signed-out visitor never gets here: the
 * middleware sends them to `/login`.
 */
export const hasBasicInfo = cache(async (): Promise<boolean> => {
  const { api, user } = await serverApi();
  if (!user) return true;
  try {
    const answer = await api.users.hasBasicInfo();
    return answer.hasBasicInfo;
  } catch {
    return true;
  }
});

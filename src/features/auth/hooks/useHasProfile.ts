"use client";

import { useQuery } from "@tanstack/react-query";
import { meQuery } from "~/lib/query/users";
import { useSession } from "~/lib/session/SessionProvider";
import { needsProfile } from "../logic/account";

/**
 * Whether the signed-in person has finished their profile. `"unknown"` while the read is in flight
 * or nobody is signed in.
 *
 * A pending action — the join someone asked for before signing in — waits for `"yes"`. A brand-new
 * account has no profile yet, `AccountChecks` opens the About-you step, and only when that is saved
 * does the join sheet open. iOS lands such an account in registration rather than back on the
 * event, so this is the same order (SPEC Rule 33).
 */
export function useHasProfile(): "unknown" | "yes" | "no" {
  const { status } = useSession();
  const me = useQuery({ ...meQuery(), enabled: status === "signedIn" });
  if (status !== "signedIn" || !me.isSuccess) return "unknown";
  return needsProfile(me.data) ? "no" : "yes";
}

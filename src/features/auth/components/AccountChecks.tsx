"use client";

import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { onboardingPath } from "~/lib/links/returnTo";
import { meQuery } from "~/lib/query/users";
import { useSession } from "~/lib/session/SessionProvider";
import { isDeletedAccount, needsProfile } from "../logic/account";

/**
 * The checks every page runs for a signed-in person: a deleted account is signed out, and an
 * account with no basic info yet is sent to `/onboarding`. Mounted once, in the root layout.
 *
 * This is the **client half of the gate** (ticket 1.5, Rule 32). The server half is in
 * `(main)/layout.tsx` and catches every page load; this one catches the case it cannot see — the
 * in-place sign-in, where `AuthDialog` signs someone in over the page they were on and no
 * navigation happens, so no layout runs again.
 */
export function AccountChecks() {
  const router = useRouter();
  const pathname = usePathname();
  const { status, signOut } = useSession();
  const me = useQuery({ ...meQuery(), enabled: status === "signedIn" });

  const deleted = me.data ? isDeletedAccount(me.data) : false;
  useEffect(() => {
    if (deleted) void signOut();
  }, [deleted, signOut]);

  const owed = status === "signedIn" && me.isSuccess && needsProfile(me.data);
  useEffect(() => {
    if (!owed || exempt(pathname)) return;
    // Read here, not with useSearchParams: that would de-opt every static page in the app, and the
    // effect only ever runs in the browser.
    router.replace(onboardingPath(`${pathname}${window.location.search}`));
  }, [owed, pathname, router]);

  return null;
}

/**
 * Onboarding itself, and the four sign-in pages, which hand the person on to `returnTo` the moment
 * they are signed in — a redirect from one of those would capture a sign-in page as the place to
 * come back to.
 */
const EXEMPT = ["/onboarding", "/login", "/register", "/verify", "/forgot-password"];

const exempt = (pathname: string): boolean => EXEMPT.includes(pathname);

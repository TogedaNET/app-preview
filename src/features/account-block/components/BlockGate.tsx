"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { ACCOUNT_BLOCKED_EVENT } from "~/lib/app-api/core";

/**
 * Takes a blocked person to `/blocked` (ticket 1.6). Mounted once, in the root layout, beside
 * `AccountChecks`.
 *
 * By the time the notice arrives the route has already recorded the case in its own cookie and
 * cleared the session, and `SessionProvider` has shown the person signed out. All that is left is
 * the navigation — which is why this is a few lines and not a flow.
 *
 * `replace`, not `push`: the page they were refused on is not somewhere to go Back to, and iOS has
 * no way back either (its cover is `interactiveDismissDisabled`).
 */
export function BlockGate() {
  const router = useRouter();
  const pathname = usePathname();
  // A banned session refuses every request, so this fires once per call in flight. One navigation
  // is enough (iOS guards the same way with `isClearingBlockedSession`).
  const sent = useRef(false);

  useEffect(() => {
    function onBlocked() {
      if (sent.current || pathname === "/blocked") return;
      sent.current = true;
      router.replace("/blocked");
    }
    window.addEventListener(ACCOUNT_BLOCKED_EVENT, onBlocked);
    return () => window.removeEventListener(ACCOUNT_BLOCKED_EVENT, onBlocked);
  }, [router, pathname]);

  return null;
}

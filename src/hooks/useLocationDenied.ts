"use client";

import { useEffect, useState } from "react";

/**
 * Whether this browser has blocked the site's access to the viewer's location (iOS
 * `LocationManager.isLocationOff`: denied or restricted). Two features ask: the event page's
 * check-in row and the join sheet's check-in notice, which both tell the viewer to ask the host
 * instead of checking themselves in.
 *
 * The permission is only read, never asked for: `permissions.query` doesn't prompt, and nothing may
 * prompt without a user action (ARCHITECTURE: geolocation only after one). Until the answer comes
 * back — and where the browser can't answer at all — it reports false, which is what iOS shows while
 * the authorization status is undetermined.
 */
export function useLocationDenied(enabled = true): boolean {
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    if (!enabled || !navigator.permissions?.query) return;
    let live = true;
    navigator.permissions
      .query({ name: "geolocation" })
      .then((status) => {
        if (live) setDenied(status.state === "denied");
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [enabled]);

  return denied;
}

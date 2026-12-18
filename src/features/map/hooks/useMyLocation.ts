"use client";

import { useCallback, useEffect, useState } from "react";
import type { Point } from "../logic/tiles";

/**
 * Whether the Locate button can work, read without prompting: `navigator.permissions` is a read, not
 * a request, so the button can already be disabled before anyone presses it (iOS `isLocationOff`).
 */
export type LocationAccess = "unknown" | "available" | "off";

export type MyLocation = {
  access: LocationAccess;
  /** True while the browser is asking or the fix is being taken. */
  locating: boolean;
  /** Where the browser last put us, for the dot on the map. */
  point: Point | null;
  /** Asks the browser for a position — only ever called from the button's own press. */
  locate: () => Promise<Point | null>;
};

export function useMyLocation(): MyLocation {
  const [access, setAccess] = useState<LocationAccess>("unknown");
  const [locating, setLocating] = useState(false);
  const [point, setPoint] = useState<Point | null>(null);

  useEffect(() => {
    if (typeof navigator === "undefined") return;
    if (!("geolocation" in navigator)) {
      setAccess("off");
      return;
    }
    if (!navigator.permissions) return;
    let live = true;
    navigator.permissions.query({ name: "geolocation" }).then(
      (status) => {
        if (!live) return;
        const read = () => setAccess(status.state === "denied" ? "off" : "available");
        read();
        // Turning it off in site settings disables the button without a reload.
        status.addEventListener("change", read);
      },
      // Firefox has refused this query in the past; the press itself still works.
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, []);

  const locate = useCallback(async () => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setAccess("off");
      return null;
    }
    setLocating(true);
    const position = await new Promise<GeolocationPosition | "denied" | null>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        resolve,
        (error) => resolve(error.code === error.PERMISSION_DENIED ? "denied" : null),
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
      );
    });
    setLocating(false);
    if (position === "denied") {
      setAccess("off");
      return null;
    }
    if (!position) return null;
    const here = { latitude: position.coords.latitude, longitude: position.coords.longitude };
    setAccess("available");
    setPoint(here);
    return here;
  }, []);

  return { access, locating, point, locate };
}

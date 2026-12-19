"use client";

import { useCallback, useEffect, useState } from "react";

/** A point on the globe, structurally the same as the map's and the feed's own. */
type Point = { latitude: number; longitude: number };

/**
 * Whether the Locate button can work, read without prompting: `navigator.permissions` is a read, not
 * a request, so the button can already be disabled before anyone presses it (iOS `isLocationOff`).
 */
export type LocationAccess = "unknown" | "available" | "off";

export type MyLocation = {
  access: LocationAccess;
  /**
   * The browser has a standing grant, so a fix can be taken without a prompt. Only then may
   * anything ask for one without a press (ticket 2.2, SPEC D3).
   */
  granted: boolean;
  /** True while the browser is asking or the fix is being taken. */
  locating: boolean;
  /** Asks the browser for a position — only ever called from the button's own press. */
  locate: () => Promise<Point | null>;
};

export function useMyLocation(): MyLocation {
  const [access, setAccess] = useState<LocationAccess>("unknown");
  const [granted, setGranted] = useState(false);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    if (typeof navigator === "undefined") return;
    if (!("geolocation" in navigator)) {
      setAccess("off");
      return;
    }
    if (!navigator.permissions) return;
    let live = true;
    let drop: (() => void) | null = null;
    navigator.permissions.query({ name: "geolocation" }).then(
      (status) => {
        if (!live) return;
        const read = () => {
          if (!live) return;
          setAccess(status.state === "denied" ? "off" : "available");
          // "prompt" is not a grant: only "granted" lets anything take a fix unasked (SPEC D3).
          setGranted(status.state === "granted");
        };
        read();
        // Turning it off in site settings disables the button without a reload.
        status.addEventListener("change", read);
        drop = () => status.removeEventListener("change", read);
      },
      // Firefox has refused this query in the past; the press itself still works.
      () => undefined,
    );
    return () => {
      live = false;
      drop?.();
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
      setGranted(false);
      return null;
    }
    if (!position) return null;
    const here = { latitude: position.coords.latitude, longitude: position.coords.longitude };
    setAccess("available");
    // A fix the person just allowed: the grant stands until they take it back.
    setGranted(true);
    return here;
  }, []);

  return { access, granted, locating, locate };
}

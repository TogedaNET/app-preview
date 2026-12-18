"use client";

import { useEffect, useState } from "react";

/**
 * Loading the Maps JavaScript API, once per tab. `'strict-dynamic'` trusts a script our own code
 * creates, so the loader needs no nonce (ARCHITECTURE §7).
 *
 * `missing` is a real state, not a failure to hide: a deployment without the browser key still
 * serves every other page, and the map says so instead of drawing nothing.
 */
export type MapsStatus = "loading" | "ready" | "failed" | "missing";

declare global {
  interface Window {
    /** Where the Maps script reports back to; set just before the script is appended. */
    __togedaMapsReady?: () => void;
    /** Google calls this when it refuses the key. */
    gm_authFailure?: () => void;
  }
}

/** One load per tab, however many components ask for it. */
let loading: Promise<void> | null = null;

function loadMaps(apiKey: string): Promise<void> {
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    if (window.google?.maps?.Map) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    // `marker` carries AdvancedMarkerElement, the HTML pins; `weekly` is Google's own default.
    script.src =
      `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}` +
      "&v=weekly&libraries=marker&loading=async&callback=__togedaMapsReady";
    script.async = true;
    window.__togedaMapsReady = () => {
      delete window.__togedaMapsReady;
      resolve();
    };
    script.onerror = () => {
      // A refused key or a blocked host: let a later mount try again.
      loading = null;
      reject(new Error("Google Maps failed to load"));
    };
    document.head.appendChild(script);
  });
  return loading;
}

export function useGoogleMaps(apiKey: string | undefined): MapsStatus {
  const [status, setStatus] = useState<MapsStatus>(apiKey ? "loading" : "missing");

  useEffect(() => {
    if (!apiKey) return;
    let live = true;
    // A refused key (wrong, unbilled, or restricted to referrers this deployment isn't among)
    // still loads the script and still calls back, so only Google's own hook tells us the map
    // will never draw. Without it Google paints its grey "Oops!" panel inside our dark page.
    window.gm_authFailure = () => {
      if (live) setStatus("failed");
    };
    loadMaps(apiKey).then(
      () => {
        if (live) setStatus("ready");
      },
      () => {
        if (live) setStatus("failed");
      },
    );
    return () => {
      live = false;
      delete window.gm_authFailure;
    };
  }, [apiKey]);

  return status;
}

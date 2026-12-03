"use client";

import { eventsApi } from "~/lib/app-api/events";
import type { ArrivalResult } from "../logic/arrival";

/** Where the browser is (iOS ArrivalCheck), then the 50 m check on the server. Asked only after a press. */
export async function checkArrival(postId: string): Promise<ArrivalResult> {
  if (typeof navigator === "undefined" || !("geolocation" in navigator)) return { kind: "noLocation" };
  const position = await new Promise<GeolocationPosition | "denied" | null>((resolve) => {
    navigator.geolocation.getCurrentPosition(
      resolve,
      (err) => resolve(err.code === err.PERMISSION_DENIED ? "denied" : null),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  });
  if (position === "denied") return { kind: "noPermission" };
  if (!position) return { kind: "noLocation" };
  try {
    const res = await eventsApi.confirmArrival({
      postId,
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
    });
    if (!res.ok) return { kind: "failed" };
    if (res.data.result === "tooFar") return { kind: "tooFar", meters: res.data.meters ?? 0 };
    return res.data.success ? { kind: "confirmed" } : { kind: "failed" };
  } catch {
    return { kind: "failed" };
  }
}

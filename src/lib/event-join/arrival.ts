// Check-in at the venue (iOS ArrivalCheck): within 50 m of the event, then the arrival call.

export const ARRIVAL_RADIUS_METERS = 50;

export type ArrivalResult =
  | { kind: "confirmed" }
  | { kind: "tooFar"; meters: number }
  /** Location access is off for the site. */
  | { kind: "noPermission" }
  /** Access is on (or not decided), but there's no position. */
  | { kind: "noLocation" }
  | { kind: "failed" };

/** Great-circle distance in metres. */
export function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** "999 m" under a kilometre, else one decimal: "1.2 km". */
export function distanceText(meters: number): string {
  return meters < 1000 ? `${meters} m` : `${(meters / 1000).toFixed(1)} km`;
}

/** What to tell the user when the check-in didn't go through. Null once confirmed. */
export function arrivalMessage(result: ArrivalResult): string | null {
  switch (result.kind) {
    case "confirmed":
      return null;
    case "tooFar":
      return `You're ${distanceText(result.meters)} away. Get within 50 m of the location to check in.`;
    case "noPermission":
      return "Location is off, so you can't check in yourself. Ask the host or a co-host at the venue to mark you as arrived, or you may be marked as a no-show.";
    case "noLocation":
      return "Couldn't get your location. Allow location access, then try again.";
    case "failed":
      return "Couldn't confirm your arrival. Please try again.";
  }
}

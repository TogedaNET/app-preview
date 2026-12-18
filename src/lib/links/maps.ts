/** The way to a place, in whichever map the browser opens (iOS opens Apple Maps with `maps://`). */
export function directionsUrl(latitude: number, longitude: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
}

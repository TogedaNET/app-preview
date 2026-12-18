// Coordinates a viewer may not have exactly. Pure, and used on the server: the browser is sent the
// coarse point, never the exact one, so no amount of poking at the page gives the venue away.

/** How far a coarse point can be from the real one: two decimals is about 1.1 km of latitude. */
const COARSE_DECIMALS = 2;

/**
 * The point to put on a map. `exact` false rounds it to a neighbourhood, which is all the wide
 * "view" embed needs — an ask-to-join event tells people the city and promises the address on
 * joining, so the exact spot must not travel with the page (ARCHITECTURE §6).
 */
export function mapPoint(
  location: { latitude: number; longitude: number },
  exact: boolean,
): { lat: number; lon: number; exact: boolean } {
  if (exact) return { lat: location.latitude, lon: location.longitude, exact };
  const factor = 10 ** COARSE_DECIMALS;
  return {
    lat: Math.round(location.latitude * factor) / factor,
    lon: Math.round(location.longitude * factor) / factor,
    exact,
  };
}

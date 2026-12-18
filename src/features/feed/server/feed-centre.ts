import "server-only";
import { cache } from "react";
import { serverApi } from "~/lib/api";

/** Where the feed looks, and the name to show for it. */
export type FeedCentre = { latitude: number; longitude: number; city: string };

/**
 * The point the feed searches around: the city on the signed-in person's own profile, which every
 * account has because registration asks for it (ticket 1.4). iOS searches around the device's last
 * known position and falls back to a city picked in its location sheet; the web has no such sheet
 * until 2.2, and asking the browser for a position as the page opens would break the product rule
 * that geolocation is only ever asked for after a user action.
 *
 * `"no-city"`: the profile holds no usable point (0,0 is what the backend keeps for an account from
 * before the city question). `"unavailable"`: the profile could not be read at all. The two are
 * told apart because one is fixed in Edit profile and the other by trying again.
 */
export const getFeedCentre = cache(async (): Promise<FeedCentre | "no-city" | "unavailable"> => {
  const { api, user } = await serverApi();
  if (!user) return "unavailable";
  try {
    const me = await api.users.getUserInfo(user.sub);
    const { latitude, longitude, name, city } = me.location;
    if (latitude === 0 && longitude === 0) return "no-city";
    return { latitude, longitude, city: city ?? name };
  } catch {
    return "unavailable";
  }
});

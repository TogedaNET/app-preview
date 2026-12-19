import "server-only";
import { cache } from "react";
import { serverApi } from "~/lib/api";
import type { CityPlace } from "~/lib/app-api/types/places";
import { cityPlaceFromLocation } from "~/features/places/logic/place";

/**
 * The city on the signed-in person's own profile, which registration asks for (ticket 1.4). It is
 * where the feeds start before anybody picks anything, and what they fall back to when Current
 * location can give no position (ticket 2.2, SPEC D2/D10). Read on the server so the first paint
 * already names a city.
 *
 * `"no-city"`: the profile holds no usable point (0,0 is what the backend keeps for an account from
 * before the city question). `"unavailable"`: the profile could not be read at all. The two are
 * told apart because one is fixed in Edit profile and the other by trying again — and either way a
 * picked city still centres the feeds.
 */
export const getProfileCity = cache(async (): Promise<CityPlace | "no-city" | "unavailable"> => {
  const { api, user } = await serverApi();
  if (!user) return "unavailable";
  try {
    const me = await api.users.getUserInfo(user.sub);
    const place = cityPlaceFromLocation(me.location);
    if (place.latitude === 0 && place.longitude === 0) return "no-city";
    return place;
  } catch {
    return "unavailable";
  }
});

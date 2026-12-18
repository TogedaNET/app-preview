import type { Metadata } from "next";
import { MapScreen } from "~/features/map/components/MapScreen";
import { requireSession } from "~/lib/auth/session";
import { env } from "~/env";

/** Where somebody is looking is their own business: never indexed, never followed. */
export const metadata: Metadata = {
  title: "Map",
  robots: { index: false, follow: false },
};

/**
 * The Map tab (iOS `MapView`). It needs an account — the region search does — so a signed-out
 * visitor is sent to sign in and back. The shell only swaps the navigation for a slim bar, so the
 * page turns them away itself (ticket 1.7's rule, QA-FINDINGS 17.1).
 *
 * The bar and the map are both the client's, because the camera decides what is read.
 */
export default async function Page() {
  await requireSession("/map");
  return (
    <MapScreen
      apiKey={env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY}
      mapId={env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID}
    />
  );
}

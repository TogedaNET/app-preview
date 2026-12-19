"use client";

import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EmptyState } from "~/components/ui/EmptyState";
import { useFeedLocation } from "~/features/feed/components/FeedLocationProvider";
import type { ResolvedPlace } from "~/lib/app-api/types/places";
import { meQuery } from "~/lib/query/users";
import { placeView, startingView } from "../logic/camera";
import { carouselOrder, listOrder } from "../logic/previews";
import { useGoogleMaps } from "../hooks/useGoogleMaps";
import { useMapEvents } from "../hooks/useMapEvents";
import { useMyLocation } from "~/hooks/useMyLocation";
import type { CameraCommand } from "./MapCanvas";
import { MapControls } from "./MapControls";
import { MapTopBar } from "./MapTopBar";
import { PreviewCarousel } from "./PreviewCarousel";
import { VisibleEventsList } from "./VisibleEventsList";

// The Maps library is the heaviest thing on the site and only this page needs it.
const MapCanvas = dynamic(() => import("./MapCanvas"), { ssr: false });

/**
 * The Map tab (iOS `MapView`). The map fills the page; the events in view are previewed in a strip
 * over it on phones and in a list beside it on desktops.
 *
 * The camera opens on the city the feeds are centred on, and otherwise on the person's profile city:
 * a browser may not be asked for a position without a press, so GPS is what the Locate button is
 * for. The feed's own location store fills `startingView`'s first argument (ticket 2.2).
 */
export function MapScreen({ apiKey, mapId }: { apiKey: string | undefined; mapId: string | undefined }) {
  const status = useGoogleMaps(apiKey);
  const { events, region, loading, failed, settle, refresh, retry } = useMapEvents();
  const location = useMyLocation();
  const me = useQuery(meQuery());
  // iOS opens the map on `pickedPlace ?? GPS` (`MapView.swift:294-296`); the feed's store holds both.
  const feed = useFeedLocation();
  const feedCity = feed.saved?.kind === "place" ? feed.saved.place : feed.fix;

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [command, setCommand] = useState<CameraCommand | null>(null);
  /** The carousel's cards: decided when it opens and frozen, so a background fetch never reshuffles. */
  const [cards, setCards] = useState<ReturnType<typeof carouselOrder> | null>(null);

  const profileCity = me.data?.location;
  /** Read once: the opening camera is the map's own, and every later move is a command. */
  const opening = useRef<ReturnType<typeof startingView> | null>(null);
  if (opening.current === null && feed.ready && (me.isSuccess || me.isError)) {
    opening.current = startingView(feedCity, profileCity);
  }

  const visible = useMemo(() => (region ? listOrder(events, region) : []), [events, region]);

  /**
   * A pin was tapped, or the map itself was. Tapping a pin outside the open cards rebuilds them
   * around it; tapping one already among them only moves the cards to it. The camera does not
   * follow a pin tap — on iOS only paging the cards moves it.
   */
  const select = useCallback(
    (id: string | null) => {
      setSelectedId(id);
      if (id === null) {
        setCards(null);
        return;
      }
      if (cards?.some((card) => card.id === id) === true) return;
      const anchor = events.find((event) => event.id === id);
      if (!anchor || !region) return;
      setCards(carouselOrder(anchor, events, region));
    },
    [cards, events, region],
  );

  /** The cards were scrolled to another event: select its pin and pan to it, keeping the zoom. */
  const page = useCallback(
    (id: string) => {
      const card = cards?.find((event) => event.id === id);
      if (!card) return;
      setSelectedId(id);
      setCommand({ kind: "centre", point: { latitude: card.latitude, longitude: card.longitude } });
    },
    [cards],
  );

  /** The desktop list only highlights a pin; it never moves the camera. */
  const highlight = useCallback((id: string | null) => setSelectedId(id), []);

  const onPick = useCallback((place: ResolvedPlace) => {
    setCommand({ kind: "region", region: placeView(place) });
  }, []);

  const onLocate = useCallback(async () => {
    const here = await location.locate();
    if (here) setCommand({ kind: "region", region: { ...here, latitudeSpan: 0.2, longitudeSpan: 0.2 } });
  }, [location]);

  // Escape closes the cards, as it closes every other layer on the site.
  // Rounded, so panning the map neither restarts a search in progress nor turns every camera
  // position into a new key in the answer memory (two decimals is about a kilometre).
  const searchBias = useMemo(
    () =>
      region
        ? { latitude: Math.round(region.latitude * 100) / 100, longitude: Math.round(region.longitude * 100) / 100 }
        : undefined,
    [region],
  );

  useEffect(() => {
    if (cards === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") select(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cards, select]);

  return (
    <>
      <MapTopBar bias={searchBias} onPick={onPick} />
      <MapFrame>
        <div className="relative flex h-full">
          <div className="relative min-w-0 flex-1">
            {status === "ready" && opening.current !== null ? (
              <MapCanvas
                events={events}
                initialRegion={opening.current}
                mapId={mapId}
                selectedId={selectedId}
                command={command}
                onSelect={select}
                onSettle={settle}
              />
            ) : status === "failed" || status === "missing" ? (
              <EmptyState icon="map" title="The map isn't available right now." message="Please try again later." />
            ) : (
              <div className="h-full w-full bg-fill" aria-hidden />
            )}

            {status === "ready" && (
              <MapControls
                loading={loading}
                locating={location.locating}
                access={location.access}
                onRefresh={refresh}
                onLocate={() => void onLocate()}
              />
            )}

            {failed && (
              <div
                role="status"
                className="pointer-events-none absolute inset-x-0 bottom-4 z-20 flex justify-center lg:bottom-auto lg:top-4"
              >
                <p className="pointer-events-auto flex items-center gap-3 rounded-full border border-hairline bg-surface/95 px-4 py-2 text-sm text-fg backdrop-blur">
                  Couldn&rsquo;t load events here.
                  <button
                    type="button"
                    onClick={retry}
                    className="font-semibold underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                  >
                    Try again
                  </button>
                </p>
              </div>
            )}

            {cards !== null && cards.length > 0 && (
              <PreviewCarousel events={cards} selectedId={selectedId} onSelect={page} onClose={() => select(null)} />
            )}
          </div>

          <VisibleEventsList events={visible} loading={loading} selectedId={selectedId} onSelect={highlight} />
        </div>
      </MapFrame>
    </>
  );
}

/**
 * The map fills what is left of the viewport. Its height is measured rather than calculated: the
 * shell puts the Get-the-app banner above the page and publishes only `--tab-bar-height`, so no CSS
 * expression knows how tall this page's own area is.
 */
function MapFrame({ children }: { children: React.ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);

  useEffect(() => {
    const measure = () => {
      const box = frame.current;
      if (!box) return;
      const top = box.getBoundingClientRect().top;
      // The shell leaves room for the phone's tab bar as the main column's bottom padding, which is
      // where the safe-area inset is resolved; reading it back is the only way to know its height.
      const main = box.closest("main");
      const reserved = main ? Number.parseFloat(getComputedStyle(main).paddingBottom) || 0 : 0;
      setHeight(Math.max(240, window.innerHeight - top - reserved));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  return (
    <div
      ref={frame}
      className="relative overflow-hidden"
      style={height === null ? { height: "60vh" } : { height: `${height}px` }}
    >
      {children}
    </div>
  );
}

"use client";

import { MarkerClusterer, GridAlgorithm } from "@googlemaps/markerclusterer";
import { useEffect, useRef } from "react";
import type { MapRegion } from "~/lib/app-api/map";
import type { MapEvent } from "~/lib/app-api/types/map";
import { regionFromBounds } from "../logic/camera";
import type { Point } from "../logic/tiles";
import { createClusterPin, createEventPin, type MapMarker, setPinSelected } from "./marker";

/**
 * A camera move asked for from outside the map. A fresh object each time, so the same move asked for
 * twice running still applies.
 */
export type CameraCommand =
  /** A place pick or the Locate button: a whole new view. */
  | { kind: "region"; region: MapRegion }
  /** Paging the carousel: move to the event, keeping the zoom (iOS `carouselPosition`). */
  | { kind: "centre"; point: Point };

type Props = {
  events: readonly MapEvent[];
  /** Where the map opens. Read once, when the map is created. */
  initialRegion: MapRegion;
  /** Google Cloud's Map ID: with it the pins carry a photo and a title, without it they are plain. */
  mapId: string | undefined;
  selectedId: string | null;
  command: CameraCommand | null;
  onSelect: (id: string | null) => void;
  /** The camera has stopped: the region it stopped on. */
  onSettle: (region: MapRegion) => void;
};

/** Points of interest are hidden, as iOS hides them. With a Map ID the cloud style does this. */
const HIDE_POI: google.maps.MapTypeStyle[] = [
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
];

const bounds = (region: MapRegion): google.maps.LatLngBoundsLiteral => ({
  north: region.latitude + region.latitudeSpan / 2,
  south: region.latitude - region.latitudeSpan / 2,
  east: region.longitude + region.longitudeSpan / 2,
  west: region.longitude - region.longitudeSpan / 2,
});

export default function MapCanvas({
  events,
  initialRegion,
  mapId,
  selectedId,
  command,
  onSelect,
  onSettle,
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<google.maps.Map | null>(null);
  const clusterer = useRef<MarkerClusterer | null>(null);
  /** One pin per event id, and the event behind a pin, so a cluster can name its first event. */
  const pins = useRef(new Map<string, MapMarker>());
  const eventOf = useRef(new Map<MapMarker, MapEvent>());
  /** The callbacks and the selection as the map's own listeners see them, always current. */
  const latest = useRef({ selectedId, onSelect, onSettle });
  latest.current = { selectedId, onSelect, onSettle };

  // The map and its clusterer, once.
  useEffect(() => {
    if (!host.current || map.current) return;
    const box = host.current;
    const byId = pins.current;
    const byMarker = eventOf.current;
    const created = new google.maps.Map(box, {
      ...(mapId ? { mapId } : { styles: HIDE_POI }),
      disableDefaultUI: true,
      zoomControl: true,
      zoomControlOptions: { position: google.maps.ControlPosition.RIGHT_CENTER },
      // One finger pans the map instead of scrolling the page behind it.
      gestureHandling: "greedy",
      clickableIcons: false,
      minZoom: 2,
    });
    created.fitBounds(bounds(initialRegion), 0);
    created.addListener("idle", () => {
      const box = created.getBounds()?.toJSON();
      if (box) latest.current.onSettle(regionFromBounds(box));
    });
    // Tapping the map itself clears the selection, as it does on iOS.
    created.addListener("click", () => latest.current.onSelect(null));

    clusterer.current = new MarkerClusterer({
      map: created,
      // iOS's ClusterMap is also a grid; its cell shrinks above zoom 13, which this one does not, so
      // past zoom 15 every pin stands alone where iOS would still group a few.
      algorithm: new GridAlgorithm({ gridSize: 88, maxZoom: 15 }),
      renderer: {
        render: ({ count, position, markers = [] }) => {
          const first = markers[0];
          const pin = createClusterPin(
            { count, position: position.toJSON(), lead: first && eventOf.current.get(first) },
            mapId,
          );
          // A cluster reads as selected while it holds the selected event (iOS `memberIDs`).
          const holdsSelection =
            latest.current.selectedId !== null &&
            markers.some((marker) => eventOf.current.get(marker)?.id === latest.current.selectedId);
          setPinSelected(pin, holdsSelection);
          return pin;
        },
      },
      // iOS selects the cluster's first event rather than zooming (MapView's `selection` tag).
      onClusterClick: (_event, cluster) => {
        const first = cluster.markers?.[0];
        const lead = first && eventOf.current.get(first);
        if (lead) latest.current.onSelect(lead.id);
      },
    });
    map.current = created;

    return () => {
      for (const pin of byId.values()) google.maps.event.clearInstanceListeners(pin);
      clusterer.current?.clearMarkers();
      clusterer.current = null;
      google.maps.event.clearInstanceListeners(created);
      map.current = null;
      byId.clear();
      byMarker.clear();
      // A map has no destroy(), and in development the effect runs twice: without this the
      // discarded map's DOM stays in the host and the next one is built on top of it.
      box.replaceChildren();
    };
    // The opening camera and the Map ID are read once, on purpose: later camera moves are commands.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The pins: add what arrived, remove what left (iOS `commit` and `finishTile`, without the spring).
  useEffect(() => {
    const group = clusterer.current;
    if (!group) return;
    const wanted = new Set(events.map((event) => event.id));

    const gone: MapMarker[] = [];
    for (const [id, pin] of pins.current) {
      if (wanted.has(id)) continue;
      gone.push(pin);
      pins.current.delete(id);
      eventOf.current.delete(pin);
    }
    // Google's registry holds a marker until its listeners go, so a panned-away pin would
    // keep its photo and label alive for the life of the tab.
    for (const pin of gone) google.maps.event.clearInstanceListeners(pin);
    if (gone.length) group.removeMarkers(gone, true);

    const added: MapMarker[] = [];
    for (const event of events) {
      if (pins.current.has(event.id)) continue;
      const pin = createEventPin(event, mapId);
      if (pin instanceof google.maps.Marker) pin.addListener("click", () => latest.current.onSelect(event.id));
      else {
        pin.gmpClickable = true;
        pin.addListener("click", () => latest.current.onSelect(event.id));
      }
      // A pin can arrive for the event that is already selected: a tile the cache had evicted,
      // fetched again while its card is still on screen.
      if (event.id === latest.current.selectedId) setPinSelected(pin, true);
      pins.current.set(event.id, pin);
      eventOf.current.set(pin, event);
      added.push(pin);
    }
    if (added.length) group.addMarkers(added, true);
    if (added.length || gone.length) group.render();
  }, [events, mapId]);

  // The selected pin grows, and the cluster holding it grows with it.
  useEffect(() => {
    for (const [id, pin] of pins.current) setPinSelected(pin, id === selectedId);
    clusterer.current?.render();
  }, [selectedId]);

  // A camera move asked for from outside.
  useEffect(() => {
    if (!command || !map.current) return;
    if (command.kind === "region") map.current.fitBounds(bounds(command.region), 0);
    else map.current.panTo({ lat: command.point.latitude, lng: command.point.longitude });
  }, [command]);

  // `region`, not `application`: this element takes no keys of its own, and application mode
  // would take the screen reader's own navigation away for nothing.
  return <div ref={host} className="size-full" aria-label="Map of events" role="region" />;
}


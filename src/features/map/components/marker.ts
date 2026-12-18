// The pins on the map: an event's photo and title, and a cluster's "+ N more" (iOS `annotation` and
// `clusteringAnnotation` in MapView.swift).
//
// Built with createElement and textContent, never innerHTML: a title is somebody's own words.
import type { MapEvent } from "~/lib/app-api/types/map";
import { formatBigNumbers } from "~/lib/format/numbers";

/** Either kind of pin: an HTML one when there is a Map ID, Google's own when there is not. */
export type MapMarker = google.maps.marker.AdvancedMarkerElement | google.maps.Marker;

/** iOS's two sizes, in Tailwind's scale: 44 px, and 60 px while selected. */
const PHOTO = "size-11";
const PHOTO_SELECTED = "size-15";

/**
 * `--color-fg`'s value. A Maps `Symbol` takes a colour string and cannot take a class, so the one
 * place a token can't reach is here — and only in the no-Map-ID fallback.
 */
const FG = "#ffffff";

function photo(image: string | null): HTMLElement {
  const wrapper = document.createElement("div");
  wrapper.className = "relative";

  const disc = document.createElement("div");
  disc.dataset.photo = "";
  disc.className = `${PHOTO} rounded-full border-[3px] border-fg bg-fill-strong bg-cover bg-center`;
  if (image) disc.style.backgroundImage = `url("${encodeURI(image)}")`;
  wrapper.appendChild(disc);

  // iOS's rotated square under the photo, pointing at the spot.
  const caret = document.createElement("div");
  caret.className = "absolute -bottom-1 left-1/2 size-2.5 -translate-x-1/2 rotate-45 bg-fg";
  wrapper.appendChild(caret);

  return wrapper;
}

function label(lines: string[]): HTMLElement {
  const box = document.createElement("div");
  box.className =
    "mt-1.5 max-w-[110px] rounded-lg bg-surface/80 px-2 py-0.5 text-center text-xs leading-tight font-semibold text-fg backdrop-blur";
  for (const line of lines) {
    const row = document.createElement("div");
    row.className = "truncate";
    row.textContent = line;
    box.appendChild(row);
  }
  return box;
}

function pinContent(image: string | null, lines: string[]): HTMLElement {
  const root = document.createElement("div");
  // The content's bottom edge sits on the coordinate, so the block is pushed down by the label's
  // height: that puts the caret's tip on the spot and hangs the title under it.
  root.className = "flex translate-y-6 cursor-pointer flex-col items-center";
  root.appendChild(photo(image));
  root.appendChild(label(lines));
  return root;
}

/** Google's own pin, for a deployment with no Map ID: a white disc that grows when selected. */
function plainPin(position: google.maps.LatLngLiteral, title: string, selected: boolean): google.maps.Marker {
  return new google.maps.Marker({
    position,
    title,
    icon: {
      path: google.maps.SymbolPath.CIRCLE,
      scale: selected ? 11 : 8,
      fillColor: FG,
      fillOpacity: 1,
      strokeColor: FG,
      strokeWeight: 2,
    },
  });
}

/** Above every other pin, so a selected one is never hidden behind its neighbours. */
const SELECTED_Z = 1000;

const isPlain = (marker: MapMarker): marker is google.maps.Marker => marker instanceof google.maps.Marker;

/** A pin for one event. With a Map ID it carries the photo and the title, as the app's does. */
export function createEventPin(event: MapEvent, mapId: string | undefined): MapMarker {
  const position = { lat: event.latitude, lng: event.longitude };
  if (!mapId) return plainPin(position, event.title, false);
  return new google.maps.marker.AdvancedMarkerElement({
    position,
    title: event.title,
    content: pinContent(event.image, [event.title]),
  });
}

/** A pin for a group of events: the first one's photo and title, then iOS's "+ N more". */
export function createClusterPin(
  { count, position, lead }: { count: number; position: google.maps.LatLngLiteral; lead: MapEvent | undefined },
  mapId: string | undefined,
): MapMarker {
  const more = `+ ${formatBigNumbers(count - 1)} more`;
  const lines = lead ? [lead.title, more] : [more];
  const title = lines.join(", ");
  if (!mapId) return plainPin(position, title, false);
  return new google.maps.marker.AdvancedMarkerElement({
    position,
    title,
    content: pinContent(lead?.image ?? null, lines),
  });
}

/** Grows the pin and lifts it above its neighbours, as iOS does on selection. */
export function setPinSelected(marker: MapMarker, selected: boolean): void {
  if (isPlain(marker)) {
    marker.setZIndex(selected ? SELECTED_Z : undefined);
    const icon = marker.getIcon();
    if (icon && typeof icon === "object" && "path" in icon) marker.setIcon({ ...icon, scale: selected ? 11 : 8 });
    return;
  }
  marker.zIndex = selected ? SELECTED_Z : undefined;
  const image = marker.content instanceof HTMLElement ? marker.content.querySelector("[data-photo]") : null;
  if (!(image instanceof HTMLElement)) return;
  image.classList.toggle(PHOTO, !selected);
  image.classList.toggle(PHOTO_SELECTED, selected);
}

"use client";

// The multi-pick review. Ported from iOS `BatchCropView`
// (`Components/PhotosView/View/BatchCropView.swift`): a strip of cards, each with its own crop,
// "Adjust Crop" for the current one, and "Add" to commit them in order.

import { useState } from "react";
import { Button } from "~/components/ui/Button";
import { Icon } from "~/components/ui/Icon";
import { Sheet } from "~/components/ui/Sheet";
import type { DecodedPhoto } from "../hooks/useImageEncode";
import { type CropBox, defaultCropBox } from "../logic/crop";
import { ImageCropper } from "./ImageCropper";

export type BatchCard = { photo: DecodedPhoto; box: CropBox };

/** The card's crop, shown without encoding it: the working copy, scaled and offset by the box. */
function CropPreview({ photo, box }: BatchCard) {
  return (
    <div className="relative aspect-[3/5] w-full overflow-hidden rounded-xl bg-fill">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={photo.src}
        alt=""
        draggable={false}
        // `max-w-none` because Tailwind's preflight caps images at the container's width, which
        // would undo the scale that makes this the crop.
        className="absolute max-w-none"
        style={{
          width: `${(photo.width / box.width) * 100}%`,
          height: `${(photo.height / box.height) * 100}%`,
          left: `${(-box.x / box.width) * 100}%`,
          top: `${(-box.y / box.height) * 100}%`,
        }}
      />
    </div>
  );
}

export function BatchReview({
  photos,
  busy = false,
  onCancel,
  onConfirm,
}: {
  photos: readonly DecodedPhoto[];
  /** The consumer is encoding the cards: "Add" shows a spinner. */
  busy?: boolean;
  onCancel: () => void;
  onConfirm: (cards: readonly BatchCard[]) => void;
}) {
  const [cards, setCards] = useState<BatchCard[]>(() =>
    photos.map((photo) => ({ photo, box: defaultCropBox(photo) })),
  );
  const [current, setCurrent] = useState(0);
  const [cropping, setCropping] = useState(false);

  const card = cards[current];

  function remove(index: number) {
    // Removing the last card cancels the whole review (BatchCropView.swift:178-186).
    if (cards.length === 1) {
      onCancel();
      return;
    }
    const next = cards.filter((_, i) => i !== index);
    setCards(next);
    // iOS follows the card itself, by id: removing another card never changes which photo is
    // selected, only its index (BatchCropView.swift:181-185).
    if (index === current) setCurrent(Math.min(index, next.length - 1));
    else if (index < current) setCurrent(current - 1);
  }

  if (cropping && card) {
    return (
      <ImageCropper
        photo={card.photo}
        initialBox={card.box}
        onCancel={() => setCropping(false)}
        onCropped={(box) => {
          setCards(cards.map((one, i) => (i === current ? { ...one, box } : one)));
          setCropping(false);
        }}
      />
    );
  }

  return (
    <Sheet
      title={`${cards.length} Photos`}
      onClose={onCancel}
      busy={busy}
      footer={
        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={() => onConfirm(cards)} loading={busy} loadingLabel="Adding…">
            Add
          </Button>
        </div>
      }
    >
      <ul className="flex gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {cards.map((one, i) => (
          <li key={one.photo.src} className="relative w-28 shrink-0">
            <button
              type="button"
              // iOS opens that card's cropper on a tap (BatchCropView.swift:155), which is what the
              // hint under the strip promises; "Adjust Crop" does the same for the current card.
              onClick={() => {
                setCurrent(i);
                setCropping(true);
              }}
              disabled={busy}
              aria-current={i === current}
              aria-label={`Adjust the crop of photo ${i + 1} of ${cards.length}`}
              className={`block w-full rounded-xl transition-opacity disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
                i === current ? "ring-2 ring-primary" : "opacity-70 hover:opacity-100"
              }`}
            >
              <CropPreview photo={one.photo} box={one.box} />
            </button>
            <button
              type="button"
              onClick={() => remove(i)}
              disabled={busy}
              aria-label="Remove photo"
              // It looks 28 px; `after` makes the touch target 44 px (SPEC § Web flow design).
              className="absolute top-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-scrim/70 text-fg backdrop-blur-sm transition-colors after:absolute after:-inset-2 after:content-[''] hover:bg-scrim/90 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <Icon name="x-mark" className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
          </li>
        ))}
      </ul>

      <div aria-hidden className="mt-3 flex justify-center gap-1.5">
        {cards.map((one, i) => (
          <span
            key={one.photo.src}
            className={`h-1.5 rounded-full transition-all ${i === current ? "w-4 bg-primary" : "w-1.5 bg-fg/25"}`}
          />
        ))}
      </div>

      <div className="mt-4 flex flex-col items-center gap-2">
        <Button variant="secondary" size="sm" onClick={() => setCropping(true)} disabled={busy || !card}>
          <Icon name="arrows-pointing-out" className="h-4 w-4" strokeWidth={2} />
          Adjust Crop
        </Button>
        {/* iOS reads "Tap a photo to adjust its crop" (BatchCropView.swift:92-99); the web control
            takes a mouse and a keyboard too, so "Select". */}
        <p className="text-center text-xs text-fg-faint">Select a photo to adjust its crop</p>
      </div>
    </Sheet>
  );
}

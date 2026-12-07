"use client";

// The crop sheet: one photo in a 3:5 frame with a zoom slider. Ported from iOS `CropView`
// (`Components/PhotosView/View/CropView.swift`), which wraps TOCropViewController with the aspect
// locked and no rotation control (CropView.swift:82; no screen ever sets a non-zero angle).
//
// It reports the crop box, not the cropped image: the batch review keeps a box per card so
// re-cropping reopens where the person left off (Rule 23), and only the consumer encodes.

import { useId, useRef, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { Button } from "~/components/ui/Button";
import { Sheet } from "~/components/ui/Sheet";
import type { DecodedPhoto } from "../hooks/useImageEncode";
import { clampCropBox, CROP_ASPECT, type CropBox, defaultCropBox } from "../logic/crop";

const MAX_ZOOM = 3;

export function ImageCropper({
  photo,
  initialBox,
  busy = false,
  onCancel,
  onCropped,
}: {
  photo: DecodedPhoto;
  /** The card's previous crop, so it reopens where it was left (Rule 23). */
  initialBox?: CropBox | null;
  /** The consumer is encoding: "Crop" shows a spinner. */
  busy?: boolean;
  onCancel: () => void;
  onCropped: (box: CropBox) => void;
}) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  // react-easy-crop rounds the box it reports, which can put it a pixel past an edge, and a box
  // that reaches outside the bitmap would be drawn with a transparent band. Both the box it starts
  // from and the one "Crop" hands over are clamped to the photo.
  const restored = initialBox === null || initialBox === undefined ? null : clampCropBox(initialBox, photo);
  // The box react-easy-crop last reported, in the working copy's own pixels. A ref, not state: it
  // changes on every drag frame and only "Crop" reads it.
  const box = useRef<CropBox>(restored ?? defaultCropBox(photo));
  const zoomId = useId();

  // The image fills the 3:5 frame, as TOCropViewController does on iOS: "contain" would shrink the
  // crop area to a sliver of a landscape photo. react-easy-crop's own "auto-cover" picks the
  // direction for its maths but puts no class on the image, so the direction is chosen here, by the
  // same test it uses (node_modules/react-easy-crop/index.js:821).
  const cover = photo.width / photo.height < CROP_ASPECT ? "horizontal-cover" : "vertical-cover";

  return (
    <Sheet
      title="Adjust Crop"
      // iOS sets .interactiveDismissDisabled() on this sheet (PhotosGridView.swift:76): a crop in
      // progress must not be lost to a stray Escape or backdrop click. Cancel is the only way out.
      dismissible={false}
      onClose={onCancel}
      busy={busy}
      footer={
        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button
            onClick={() => onCropped(clampCropBox(box.current, photo))}
            loading={busy}
            loadingLabel="Cropping…"
          >
            Crop
          </Button>
        </div>
      }
    >
      <div className="relative mx-auto aspect-[3/5] w-full max-w-[14rem] overflow-hidden rounded-2xl bg-fill">
        <Cropper
          image={photo.src}
          aspect={CROP_ASPECT}
          crop={crop}
          zoom={zoom}
          maxZoom={MAX_ZOOM}
          objectFit={cover}
          // Tailwind's preflight caps images at the container's width, which would squash a photo
          // that covers the frame sideways.
          classes={{ mediaClassName: "max-w-none" }}
          initialCroppedAreaPixels={restored ?? undefined}
          onCropChange={setCrop}
          onZoomChange={setZoom}
          onCropComplete={(_: Area, pixels: Area) => {
            box.current = pixels;
          }}
        />
      </div>
      <div className="mt-4">
        <label htmlFor={zoomId} className="mb-2 block text-center text-xs text-fg-faint">
          Drag to move, then zoom
        </label>
        <input
          id={zoomId}
          type="range"
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          value={zoom}
          disabled={busy}
          onChange={(e) => setZoom(Number(e.target.value))}
          className="w-full accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        />
      </div>
    </Sheet>
  );
}

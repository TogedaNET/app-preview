// The crop box and its geometry, ported from iOS `CropView` and `BatchCropItem`
// (`Components/PhotosView/View/CropView.swift`, `BatchCropView.swift`).
// Pure: no DOM. `crop.test.ts` covers every rule.

/** iOS `CROPPING_WIDTH` / `CROPPING_HEIGHT` (Constants/GeneralData.swift:10-11). Not configurable. */
export const CROP_WIDTH = 600;
export const CROP_HEIGHT = 1000;

/** 3:5 portrait. The crop is aspect-locked to it (CropView.swift:82). */
export const CROP_ASPECT = CROP_WIDTH / CROP_HEIGHT;

export type Size = { width: number; height: number };
export type CropBox = { x: number; y: number; width: number; height: number };

/**
 * The default crop for a photo in the batch review: the largest centred 3:5 rectangle, floored
 * (iOS `BatchCropItem.init`, BatchCropView.swift:20-27).
 * A photo wider than 3:5 keeps its full height and is centred horizontally; a taller one keeps its
 * full width and is centred vertically.
 */
export function defaultCropBox({ width, height }: Size): CropBox {
  if (width <= 0 || height <= 0) return { x: 0, y: 0, width: 0, height: 0 };
  if (width / height > CROP_ASPECT) {
    const boxWidth = Math.floor(height * CROP_ASPECT);
    return { x: Math.floor((width - boxWidth) / 2), y: 0, width: boxWidth, height };
  }
  const boxHeight = Math.floor(width / CROP_ASPECT);
  return { x: 0, y: Math.floor((height - boxHeight) / 2), width, height: boxHeight };
}

/**
 * The size a cropped region is written out at: scaled to fit inside 600 × 1000, aspect preserved
 * (iOS `CropView.resize`, CropView.swift:22-46, which picks the smaller of the two ratios).
 *
 * Because the crop is aspect-locked to 3:5 this is always exactly 600 × 1000 — **including when the
 * crop region is smaller than that, which upscales it.** That is iOS's behaviour, kept on purpose
 * so a photo saved from the web is the same size as one saved from the app.
 */
export function cropOutputSize({ width, height }: Size): Size {
  if (width <= 0 || height <= 0) return { width: 0, height: 0 };
  const widthRatio = CROP_WIDTH / width;
  const heightRatio = CROP_HEIGHT / height;
  const ratio = widthRatio > heightRatio ? heightRatio : widthRatio;
  return { width: Math.round(width * ratio), height: Math.round(height * ratio) };
}

/** Keeps a crop box inside the photo, for a box restored from a previous crop. */
export function clampCropBox(box: CropBox, photo: Size): CropBox {
  const width = Math.min(box.width, photo.width);
  const height = Math.min(box.height, photo.height);
  return {
    width,
    height,
    x: Math.min(Math.max(box.x, 0), Math.max(photo.width - width, 0)),
    y: Math.min(Math.max(box.y, 0), Math.max(photo.height - height, 0)),
  };
}

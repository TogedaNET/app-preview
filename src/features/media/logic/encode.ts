// How big an image is drawn before it is re-encoded, ported from iOS `ImageHelpers`
// (`Helpers/ImageHelpers.swift`) and `ChatViewModel.resizeImage`.
// Pure maths: no DOM. The canvas work that uses it lives in `../hooks/useImageEncode.ts`.

import { CROP_HEIGHT } from "./crop";

/**
 * Neither side of a decoded photo may exceed this before cropping. iOS decodes straight to this
 * bound so loading several full-resolution library photos cannot exhaust memory
 * (`downsampledImage`, ImageHelpers.swift:42-52, `kCGImageSourceThumbnailMaxPixelSize: 2048`).
 */
export const MAX_PIXEL_SIZE = 2048;

/** Every upload is JPEG at this quality, whatever came in (PhotoPickerViewModel.swift:247). */
export const JPEG_QUALITY = 0.9;

/** Chat images are capped by height, not by the longest side (ChatViewModel.swift:233). */
export const CHAT_MAX_HEIGHT = CROP_HEIGHT;

/** Report evidence is capped at a taller bound (ReportEvidenceViewModel.swift:40). */
export const EVIDENCE_MAX_HEIGHT = 1500;

export type Size = { width: number; height: number };

/**
 * The size to decode a photo at: scaled down so neither side exceeds `maxPixelSize`, aspect
 * preserved. A photo already within the bound is left alone — it is never scaled up
 * (ImageHelpers.swift:42-52).
 */
export function downsampledSize({ width, height }: Size, maxPixelSize: number = MAX_PIXEL_SIZE): Size {
  if (width <= 0 || height <= 0) return { width: 0, height: 0 };
  const longest = Math.max(width, height);
  if (longest <= maxPixelSize) return { width, height };
  const ratio = maxPixelSize / longest;
  return { width: Math.round(width * ratio), height: Math.round(height * ratio) };
}

/**
 * The size to draw an image at when a feature caps its height: scaled so the height is at most
 * `maxHeight`, aspect preserved. A shorter image is left alone
 * (iOS `resizeImage(image:targetHeight:)`, ChatViewModel.swift:204-221; and
 * `resizeImage(_:maxHeight:)`, ImageHelpers.swift:30-39, which report evidence uses).
 */
export function heightCappedSize({ width, height }: Size, maxHeight: number): Size {
  if (width <= 0 || height <= 0) return { width: 0, height: 0 };
  if (height <= maxHeight) return { width, height };
  const ratio = maxHeight / height;
  return { width: Math.round(width * ratio), height: maxHeight };
}

"use client";

// The canvas side of the picker: a picked file becomes an upright, downsampled working copy, and a
// crop box becomes the JPEG that gets uploaded. Ported from iOS `ImageHelpers`
// (`downsampledImage`, `loadImages`) and `CropView.resize`; the maths lives in `../logic/`.
//
// Two encodes, not one: the working copy is a JPEG so the cropper has a cheap `src` and nothing
// holds a 12 MB `ImageBitmap` per slot for as long as the picker is open. iOS keeps a downsampled
// `UIImage` instead, which is the same picture with a different memory bill; the second encode is
// invisible because the crop is scaled down to 600 × 1000 afterwards.
//
// The canvas is also what strips EXIF: nothing of the original file's metadata, GPS included,
// survives `drawImage` (CLAUDE.md § Security, "Uploads"), and the working copy is already clean.

import { useCallback, useEffect, useRef } from "react";
import { MAX_PHOTO_BYTES } from "~/lib/media/photos";
import { type CropBox, cropOutputSize } from "../logic/crop";
import { downsampledSize, heightCappedSize, JPEG_QUALITY } from "../logic/encode";

/** Good enough that the second encode cannot be seen, small enough to hold six of them. */
const WORKING_QUALITY = 0.92;

export type DecodedPhoto = {
  /** The working copy: upright, at most 2048 px a side, no EXIF. */
  blob: Blob;
  /** An object URL for `blob`, for the cropper's source and the slot preview. */
  src: string;
  /** The working copy's size, which is the coordinate space every crop box is in. */
  width: number;
  height: number;
};

/** A photo that has been cropped and is ready to upload: what a picker slot holds. */
export type PickedPhoto = {
  /** Stable for the life of the pick, so an upload's result can be matched back to its slot. */
  id: string;
  /** The JPEG that gets uploaded. */
  blob: Blob;
  /** An object URL for `blob`, for the slot's preview. */
  src: string;
};

export type DecodeResult = {
  /** The photos that decoded, in the order they were picked (Rule 2). */
  photos: DecodedPhoto[];
  /** How many files were over the 10 MB limit (Rule 14). */
  tooLarge: number;
  /** How many files were not images we can read (Rule 13). */
  undecodable: number;
};

function canvasOf(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  // Null only when the canvas cannot be allocated at all; there is nothing to fall back to.
  if (!ctx) throw new Error("No 2D canvas context");
  return { canvas, ctx };
}

function toJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Canvas toBlob failed"))),
      "image/jpeg",
      quality,
    );
  });
}

/** Decodes one file into its working copy. Throws when the file is not an image we can read. */
async function toWorkingCopy(file: Blob): Promise<Omit<DecodedPhoto, "src">> {
  // `from-image` applies the EXIF orientation, so a sideways phone photo comes in upright (Rule 3).
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const size = downsampledSize({ width: bitmap.width, height: bitmap.height });
    const { canvas, ctx } = canvasOf(size.width, size.height);
    ctx.drawImage(bitmap, 0, 0, size.width, size.height);
    return { blob: await toJpeg(canvas, WORKING_QUALITY), ...size };
  } finally {
    bitmap.close();
  }
}

export function useImageEncode() {
  const urls = useRef<string[]>([]);

  // A picker that unmounts mid-flow would otherwise leak every working copy it made.
  useEffect(
    () => () => {
      urls.current.forEach((url) => URL.revokeObjectURL(url));
      urls.current = [];
    },
    [],
  );

  /**
   * Decodes the picked files in parallel, keeping the picked order. A file that is too large or
   * that cannot be decoded is left out and counted, and the rest go through (Rules 2, 13, 14).
   */
  const decodeFiles = useCallback(async (files: readonly File[]): Promise<DecodeResult> => {
    let tooLarge = 0;
    const small = files.filter((file) => {
      if (file.size <= MAX_PHOTO_BYTES) return true;
      tooLarge += 1;
      return false;
    });

    const settled = await Promise.allSettled(small.map((file) => toWorkingCopy(file)));
    const photos: DecodedPhoto[] = [];
    let undecodable = 0;
    for (const one of settled) {
      if (one.status === "rejected") {
        undecodable += 1;
        continue;
      }
      const src = URL.createObjectURL(one.value.blob);
      urls.current.push(src);
      photos.push({ ...one.value, src });
    }
    return { photos, tooLarge, undecodable };
  }, []);

  /**
   * The JPEG that gets uploaded: the crop region drawn at `cropOutputSize`, quality 0.9
   * (Rules 22, 24). `maxHeight` caps the height instead of fitting the 3:5 box, which is what chat
   * images and report evidence need (Rule 26); the photo pickers leave it out.
   */
  const encodeCrop = useCallback(
    async (photo: DecodedPhoto, box: CropBox, { maxHeight }: { maxHeight?: number } = {}): Promise<PickedPhoto> => {
      const bitmap = await createImageBitmap(photo.blob);
      try {
        const size =
          maxHeight === undefined
            ? cropOutputSize(box)
            : heightCappedSize({ width: box.width, height: box.height }, maxHeight);
        const { canvas, ctx } = canvasOf(size.width, size.height);
        ctx.drawImage(bitmap, box.x, box.y, box.width, box.height, 0, 0, size.width, size.height);
        const blob = await toJpeg(canvas, JPEG_QUALITY);
        const src = URL.createObjectURL(blob);
        urls.current.push(src);
        return { id: crypto.randomUUID(), blob, src };
      } finally {
        bitmap.close();
      }
    },
    [],
  );

  /** Releases a working copy's or a cropped photo's object URL, once its slot or card is gone. */
  const release = useCallback((photo: { src: string }) => {
    urls.current = urls.current.filter((url) => url !== photo.src);
    URL.revokeObjectURL(photo.src);
  }, []);

  return { decodeFiles, encodeCrop, release };
}

"use client";

// The photos attached to a report (iOS `ReportEvidenceViewModel`): picked, height-capped to 1500 px,
// re-encoded as JPEG — which is what strips EXIF and GPS — and uploaded at once, as iOS uploads on
// pick. Only the ones that are up contribute URLs; a failure is left out of the report, never a
// hole in it (SPEC rule 18).
//
// It owns no second upload path: decoding is 1.3's `useImageEncode`, sending is its `useUpload`.

import { useCallback, useRef, useState } from "react";
import { type DecodedPhoto, useImageEncode } from "~/features/media/hooks/useImageEncode";
import { useUpload } from "~/features/media/hooks/useUpload";
import { EVIDENCE_MAX_HEIGHT } from "~/features/media/logic/encode";
import { type PickNotice, pickNotice } from "~/features/media/logic/notice";
import { PHOTO_BUCKETS } from "~/lib/media/photos";
import { MAX_EVIDENCE } from "~/lib/validation/report";

/** One attached photo: its preview, and where it ended up if it got there. */
export type EvidencePhoto = {
  id: string;
  /** An object URL for the thumbnail. */
  src: string;
  /** The bucket URL once it is up; null while it is in flight or after it failed. */
  url: string | null;
  failed: boolean;
};

/** The whole image, not a crop: iOS resizes the picked photo and uploads it as it is. */
const wholeImage = (photo: DecodedPhoto) => ({ x: 0, y: 0, width: photo.width, height: photo.height });

export function useEvidence() {
  const { decodeFiles, encodeCrop, release } = useImageEncode();
  const upload = useUpload(PHOTO_BUCKETS.profile);
  const [photos, setPhotos] = useState<readonly EvidencePhoto[]>([]);
  const [notice, setNotice] = useState<PickNotice | null>(null);
  const [decoding, setDecoding] = useState(false);
  /** The JPEG behind each thumbnail, so a failed photo can be sent again without re-picking it. */
  const blobs = useRef(new Map<string, Blob>());
  /** Readable without waiting for a render, so one pick's result can't overwrite the next's. */
  const latest = useRef<readonly EvidencePhoto[]>([]);

  const apply = useCallback((next: readonly EvidencePhoto[]) => {
    latest.current = next;
    setPhotos(next);
  }, []);

  /**
   * Sends every photo that isn't up yet — the ones just added and any that failed earlier — in one
   * run. `useUpload.start` replaces its own set each time, so an outstanding photo left out of a run
   * could never be retried.
   */
  const send = useCallback(
    async (list: readonly EvidencePhoto[]) => {
      const outstanding = list.filter((photo) => photo.url === null);
      if (outstanding.length === 0) return;
      apply(list.map((photo) => (photo.url === null ? { ...photo, failed: false } : photo)));

      const entries = outstanding.flatMap((photo) => {
        const blob = blobs.current.get(photo.id);
        return blob ? [{ id: photo.id, blob }] : [];
      });
      const items = await upload.start(entries);

      const urls = new Map(items.flatMap((item) => (item.status === "done" && item.url ? [[item.id, item.url]] : [])));
      const failed = new Set(items.filter((item) => item.status === "failed").map((item) => item.id));
      // Read from `latest`, not `list`: a photo may have been removed while the upload ran.
      apply(
        latest.current.map((photo) => {
          const url = urls.get(photo.id);
          if (url) return { ...photo, url, failed: false };
          return failed.has(photo.id) ? { ...photo, failed: true } : photo;
        }),
      );
    },
    [apply, upload],
  );

  /** Decodes, caps and uploads the picked files, keeping the picked order. */
  const add = useCallback(
    async (files: readonly File[]) => {
      setNotice(null);
      const room = MAX_EVIDENCE - latest.current.length;
      if (room <= 0) return;
      const kept = files.slice(0, room);
      const dropped = files.length - kept.length;

      setDecoding(true);
      const { photos: decoded, tooLarge, undecodable } = await decodeFiles(kept);

      const added: EvidencePhoto[] = [];
      let unusable = undecodable;
      for (const photo of decoded) {
        try {
          const picked = await encodeCrop(photo, wholeImage(photo), { maxHeight: EVIDENCE_MAX_HEIGHT });
          blobs.current.set(picked.id, picked.blob);
          added.push({ id: picked.id, src: picked.src, url: null, failed: false });
        } catch {
          // The canvas can refuse an image it cannot draw.
          unusable += 1;
        } finally {
          release(photo);
        }
      }
      setDecoding(false);

      setNotice(pickNotice({ tooLarge, unusable, usable: added.length, dropped, room }));

      if (added.length === 0) return;
      await send([...latest.current, ...added]);
    },
    [decodeFiles, encodeCrop, release, send],
  );

  /** Sends the failures again. */
  const retry = useCallback(async () => {
    setNotice(null);
    await send(latest.current);
  }, [send]);

  /** Drops everything, for when the sheet moves to a different reason (iOS makes a new view model). */
  const reset = useCallback(() => {
    for (const photo of latest.current) release(photo);
    blobs.current = new Map();
    setNotice(null);
    upload.reset();
    apply([]);
  }, [apply, release, upload]);

  const remove = useCallback(
    (id: string) => {
      setNotice(null);
      const photo = latest.current.find((one) => one.id === id);
      if (photo) release(photo);
      blobs.current.delete(id);
      apply(latest.current.filter((one) => one.id !== id));
    },
    [apply, release],
  );

  return {
    photos,
    notice,
    /** A pick is being decoded or sent: Add and Report wait for it (SPEC rule 20). */
    busy: decoding || upload.status === "running",
    /** The URLs the report carries, in the order they were attached. */
    urls: photos.flatMap((photo) => (photo.url === null ? [] : [photo.url])),
    anyFailed: photos.some((photo) => photo.failed),
    full: photos.length >= MAX_EVIDENCE,
    add,
    retry,
    remove,
    reset,
  };
}

export type Evidence = ReturnType<typeof useEvidence>;

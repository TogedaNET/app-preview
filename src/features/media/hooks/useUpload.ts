"use client";

// Uploads a set of photos and reports what happened to each one. Ported from iOS
// `PhotoPickerViewModel.uploadImages` (parallel, slot order kept) and `ReportEvidenceViewModel`
// (per-item state, retry only the failures); the state machine itself is `../logic/upload-state`.
//
// The consumer owns the photos and their order: it passes an `id` per photo — the slot index, for a
// picker — and reads the URLs back by that id.

import { useCallback, useEffect, useRef, useState } from "react";
import { uploadsApi } from "~/lib/app-api/uploads";
import type { PhotoBucket } from "~/lib/media/photos";
import {
  cancelPending,
  doneCount,
  failedIds,
  listStatus,
  markDone,
  markFailed,
  markUploading,
  queued,
  retryFailed,
  type UploadItem,
  uploadedUrls,
} from "../logic/upload-state";

export type UploadEntry = { id: string; blob: Blob };

export function useUpload(bucket: PhotoBucket) {
  const [items, setItems] = useState<UploadItem[]>([]);
  /** The blobs by id, so a retry can re-send one without the consumer handing it over again. */
  const blobs = useRef(new Map<string, Blob>());
  const abort = useRef<AbortController | null>(null);
  /** The rendered state, readable without waiting for a render, so `retry` never sees a stale list. */
  const latest = useRef<UploadItem[]>([]);

  const apply = useCallback((next: UploadItem[]) => {
    latest.current = next;
    setItems(next);
  }, []);

  useEffect(
    () => () => {
      abort.current?.abort();
    },
    [],
  );

  /** Uploads the given ids in parallel and resolves to the whole set's final state (Rule 30). */
  const run = useCallback(
    async (ids: readonly string[], from: UploadItem[]): Promise<UploadItem[]> => {
      const controller = new AbortController();
      abort.current = controller;

      // The authority on this run's state: `setItems` only mirrors it for the UI, so a render in
      // flight can never lose an item's result.
      let current = from;
      const step = (next: UploadItem[]) => {
        current = next;
        apply(next);
      };

      step(ids.reduce((acc, id) => markUploading(acc, id), from));

      await Promise.all(
        ids.map(async (id) => {
          const blob = blobs.current.get(id);
          if (!blob) {
            step(markFailed(current, id));
            return;
          }
          const form = new FormData();
          form.append("file", blob, "photo.jpeg");
          form.append("bucketName", bucket);
          try {
            const res = await uploadsApi.uploadPhoto(form, controller.signal);
            step(res.ok ? markDone(current, id, res.data.url) : markFailed(current, id));
          } catch {
            // An abort lands here too, and `cancel` has already marked the pending items.
            if (!controller.signal.aborted) step(markFailed(current, id));
          }
        }),
      );

      // A cancel marked the rendered items, but this run's own copy still shows them in flight.
      if (controller.signal.aborted) step(cancelPending(current));
      abort.current = null;
      return current;
    },
    [apply, bucket],
  );

  /** Starts a fresh run. Resolves to the final state, so a consumer can save straight after. */
  const start = useCallback(
    async (entries: readonly UploadEntry[]): Promise<UploadItem[]> => {
      blobs.current = new Map(entries.map((entry) => [entry.id, entry.blob]));
      return await run(
        entries.map((entry) => entry.id),
        queued(entries.map((entry) => entry.id)),
      );
    },
    [run],
  );

  /** Re-sends only the photos that failed; the ones that are up keep their URLs (Rule 31). */
  const retry = useCallback(async (): Promise<UploadItem[]> => {
    const from = latest.current;
    const ids = failedIds(from);
    if (ids.length === 0) return from;
    return await run(ids, retryFailed(from));
  }, [run]);

  /** Aborts what is still in flight. Photos already up keep their URLs (Rule 25). */
  const cancel = useCallback(() => {
    apply(cancelPending(latest.current));
    abort.current?.abort();
    abort.current = null;
  }, [apply]);

  const reset = useCallback(() => {
    abort.current?.abort();
    abort.current = null;
    blobs.current = new Map();
    apply([]);
  }, [apply]);

  return {
    items,
    status: listStatus(items),
    done: doneCount(items),
    urls: uploadedUrls(items),
    start,
    retry,
    cancel,
    reset,
  };
}

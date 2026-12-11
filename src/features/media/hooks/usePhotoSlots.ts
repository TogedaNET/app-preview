"use client";

import { useCallback, useState } from "react";
import type { PhotoPickerChange } from "../components/PhotoPicker";
import type { PickedPhoto } from "./useImageEncode";
import { useUpload } from "./useUpload";
import { resolveOrder, type Slot } from "../logic/slots";
import type { PhotoBucket } from "~/lib/media/photos";

/**
 * The bookkeeping between `PhotoPicker` and a form that saves photo URLs: upload each new pick once,
 * remember where it landed, and publish the slot order with the gaps closed.
 *
 * Keyed by the pick's own id, so a photo already uploaded is never sent twice — the picker can be
 * rebuilt, reordered or scrolled past without re-uploading. iOS instead re-uploads every photo on
 * each save and appends the URLs (`PhotoPickerViewModel.swift:150`), which can push the array past
 * the backend's six; that behaviour is deliberately not ported.
 *
 * `urls` is empty until every pick has an URL: a partial list would save a profile with photos
 * missing, so the form keeps the previous value until the whole set resolves. `ready` says which
 * kind of empty it is — nothing picked at all, or an upload still outstanding — because a form
 * cannot tell those apart from the list alone, and "they removed every photo" must reach it.
 *
 * Onboarding's `PhotosStep` (ticket 1.5) does this inline and predates the hook. It could adopt it,
 * which would leave one copy of the logic; left alone here because this ticket has no reason to
 * change the sign-up flow's behaviour.
 */
export function usePhotoSlots(bucket: PhotoBucket) {
  const upload = useUpload(bucket);
  /** Where each uploaded pick ended up, by `PickedPhoto.id`. */
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [slots, setSlots] = useState<ReadonlyArray<Slot<PickedPhoto>>>([]);
  const [resolved, setResolved] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [changed, setChanged] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const publish = useCallback((next: ReadonlyArray<Slot<PickedPhoto>>, at: Record<string, string>) => {
    const order = resolveOrder(next, (picked) => at[picked.id] ?? null);
    setResolved(order.ok ? [...order.urls] : []);
    setReady(order.ok);
  }, []);

  const absorb = useCallback(
    (items: ReadonlyArray<{ id: string; status: string; url?: string | null }>, at: Record<string, string>) => {
      const next = { ...at };
      for (const item of items) if (item.status === "done" && item.url) next[item.id] = item.url;
      setUrls(next);
      setFailed(items.some((item) => item.status === "failed"));
      return next;
    },
    [],
  );

  /** Call from the picker's `onChange`: uploads whatever is new, then republishes the order. */
  const onPickerChange = useCallback(
    ({ slots: next, changed: nextChanged }: PhotoPickerChange) => {
      setSlots(next);
      setChanged(nextChanged);
      const waiting = next.flatMap((slot) =>
        slot.picked && !urls[slot.picked.id] ? [{ id: slot.picked.id, blob: slot.picked.blob }] : [],
      );
      if (waiting.length === 0) {
        publish(next, urls);
        setFailed(false);
        return;
      }
      void (async () => {
        setBusy(true);
        setFailed(false);
        try {
          publish(next, absorb(await upload.start(waiting), urls));
        } finally {
          setBusy(false);
        }
      })();
    },
    [urls, upload, publish, absorb],
  );

  /** Re-sends only the failures, as `useUpload` does. */
  const retry = useCallback(async () => {
    setBusy(true);
    try {
      publish(slots, absorb(await upload.retry(), urls));
    } finally {
      setBusy(false);
    }
  }, [slots, urls, upload, publish, absorb]);

  return {
    /** The photo URLs in slot order, or none while an upload is outstanding. */
    urls: resolved,
    /**
     * Whether `urls` is the whole truth: the slots resolved, so an empty list really means no
     * photos. False before the picker has reported anything and while an upload is outstanding,
     * when the previous value is the safer one to keep.
     */
    ready,
    /** A pick, a delete or a reorder since the existing photos loaded (iOS `hasPhotoChanges`). */
    changed,
    /** An upload is running. */
    busy,
    /** At least one upload failed; offer `retry`. */
    failed,
    uploading: upload.status === "running",
    onPickerChange,
    retry,
  };
}

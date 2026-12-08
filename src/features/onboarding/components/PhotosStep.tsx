"use client";

import { useCallback, useState } from "react";
import { Banner } from "~/components/ui/Banner";
import { Button } from "~/components/ui/Button";
import { PhotoPicker } from "~/features/media/components/PhotoPicker";
import type { PickedPhoto } from "~/features/media/hooks/useImageEncode";
import { useUpload } from "~/features/media/hooks/useUpload";
import { resolveOrder, type Slot } from "~/features/media/logic/slots";
import { PHOTO_BUCKETS } from "~/lib/media/photos";
import { MAX_PHOTOS } from "~/lib/validation/profile";
import type { Onboarding } from "../hooks/useOnboarding";

/**
 * Step 6 (iOS `RegistrationPhotosView`): one to six photos, through 1.3's picker and uploader.
 *
 * Each photo is uploaded as soon as it is cropped, keyed by the pick's own id, so going back to
 * this step and forward again sends nothing twice. iOS instead uploads every photo again on each
 * `Next` and **appends** the URLs (`PhotoPickerViewModel.swift:150`), which can push the array past
 * the backend's six — Rule 29, deliberately not ported.
 */
export function PhotosStep({ flow }: { flow: Onboarding }) {
  const upload = useUpload(PHOTO_BUCKETS.profile);
  /** The URL each uploaded pick ended up at, by `PickedPhoto.id`. */
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(false);
  const [slots, setSlots] = useState<ReadonlyArray<Slot<PickedPhoto>>>([]);

  const { update, setStepBusy } = flow;

  /** The photos in slot order with the gaps closed, or none while one is still missing (Rule 20). */
  const publish = useCallback(
    (nextSlots: ReadonlyArray<Slot<PickedPhoto>>, nextUrls: Record<string, string>) => {
      const order = resolveOrder(nextSlots, (picked) => nextUrls[picked.id] ?? null);
      update({ photos: order.ok ? order.urls : [] });
    },
    [update],
  );

  const send = useCallback(
    async (
      entries: ReadonlyArray<{ id: string; blob: Blob }>,
      nextSlots: ReadonlyArray<Slot<PickedPhoto>>,
    ) => {
      setStepBusy(true);
      setFailed(false);
      try {
        const items = await upload.start(entries);
        const next = { ...urls };
        for (const item of items) if (item.status === "done" && item.url) next[item.id] = item.url;
        setUrls(next);
        setFailed(items.some((item) => item.status === "failed"));
        publish(nextSlots, next);
      } finally {
        setStepBusy(false);
      }
    },
    [upload, urls, publish, setStepBusy],
  );

  const retry = useCallback(async () => {
    setStepBusy(true);
    try {
      const items = await upload.retry();
      const next = { ...urls };
      for (const item of items) if (item.status === "done" && item.url) next[item.id] = item.url;
      setUrls(next);
      setFailed(items.some((item) => item.status === "failed"));
      publish(slots, next);
    } finally {
      setStepBusy(false);
    }
  }, [upload, urls, publish, slots, setStepBusy]);

  return (
    <div className="flex flex-col gap-3">
      <PhotoPicker
        slots={MAX_PHOTOS}
        // Going back to this step rebuilds the picker, which keeps its slots itself. The photos
        // that are already uploaded come back from the answers, as they would on an edit screen,
        // so the grid matches what `Next` would send (Rule 31).
        existingUrls={flow.answers.photos}
        disabled={flow.busy}
        onChange={({ slots: next }) => {
          setSlots(next);
          const waiting = next.flatMap((slot) =>
            slot.picked && !urls[slot.picked.id]
              ? [{ id: slot.picked.id, blob: slot.picked.blob }]
              : [],
          );
          if (waiting.length === 0) {
            publish(next, urls);
            setFailed(false);
            return;
          }
          void send(waiting, next);
        }}
      />
      {flow.busy && upload.status === "running" && (
        <p aria-live="polite" className="text-sm text-fg-muted">
          Uploading photos…
        </p>
      )}
      {failed && !flow.busy && (
        <Banner
          tone="error"
          action={
            <Button size="sm" variant="secondary" onClick={() => void retry()}>
              Try again
            </Button>
          }
        >
          Couldn&apos;t upload your photos.
        </Banner>
      )}
    </div>
  );
}

"use client";

// The photo grid: pick, crop, reorder and delete up to `slots` photos. Ported from iOS
// `PhotoPickerViewModel` + `PhotosGridView` (`Components/PhotosView/`). The rules it follows are
// numbered in ios-port/media/SPEC.md and live in `../logic/slots.ts`.
//
// It owns the slots and reports them on every change; uploading is the consumer's job (`useUpload`),
// because only the consumer knows which bucket and when to save.

import { useRef, useState } from "react";
import { Banner } from "~/components/ui/Banner";
import { Skeleton } from "~/components/ui/Skeleton";
import { ALLOWED_IMAGE_TYPES } from "~/lib/media/photos";
import { type DecodedPhoto, type PickedPhoto, useImageEncode } from "../hooks/useImageEncode";
import type { CropBox } from "../logic/crop";
import {
  batchTargetSlots,
  clearSlot,
  commitBatch,
  DEFAULT_SLOT_COUNT,
  hasPhotoChanges,
  loadExistingUrls,
  moveSlot,
  pickRoute,
  selectionLimit,
  type Slot,
} from "../logic/slots";
import { BatchReview, type BatchCard } from "./BatchReview";
import { ImageCropper } from "./ImageCropper";
import { PhotoSlot } from "./PhotoSlot";

export type PhotoPickerChange = {
  slots: Array<Slot<PickedPhoto>>;
  /** A new photo, a delete or a reorder since the existing photos were loaded (Rule 8). */
  changed: boolean;
};

export function PhotoPicker({
  slots: slotCount = DEFAULT_SLOT_COUNT,
  existingUrls = [],
  disabled = false,
  coverSuggestion = null,
  onChange,
}: {
  slots?: number;
  /** Photos already on S3, for an edit screen. Read once, when the picker mounts. */
  existingUrls?: readonly string[];
  /** The consumer is saving: every cell stops responding. */
  disabled?: boolean;
  /**
   * "Use your profile picture as the cover": offered only while every slot is empty, and it fills
   * slot 0 with that photo uncropped (Rules 40, 41). The caller passes null when there is no photo.
   */
  coverSuggestion?: { url: string; label: string } | null;
  onChange: (change: PhotoPickerChange) => void;
}) {
  const { decodeFiles, encodeCrop, release } = useImageEncode();
  const [slots, setSlots] = useState<Array<Slot<PickedPhoto>>>(() =>
    loadExistingUrls<PickedPhoto>(existingUrls, slotCount),
  );
  const [dirty, setDirty] = useState(false);
  const [target, setTarget] = useState<number | null>(null);
  const [pending, setPending] = useState<DecodedPhoto[]>([]);
  const [notice, setNotice] = useState<{ tone: "error" | "info"; text: string } | null>(null);
  const [decoding, setDecoding] = useState(false);
  const [encoding, setEncoding] = useState(false);
  const [dragging, setDragging] = useState<number | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  function apply(next: Array<Slot<PickedPhoto>>, nextDirty = dirty) {
    setSlots(next);
    setDirty(nextDirty);
    onChange({ slots: next, changed: hasPhotoChanges(next, nextDirty) });
  }

  function pick(index: number) {
    setTarget(index);
    setNotice(null);
    fileInput.current?.click();
  }

  async function onFiles(files: readonly File[]) {
    // iOS hands the limit to the system picker, which enforces it. The browser cannot, so the
    // extras are dropped here and the person is told (Rule 12, Rule 15).
    const limit = selectionLimit(slots, target);
    const kept = files.slice(0, limit);
    const dropped = files.length - kept.length;

    setDecoding(true);
    const { photos, tooLarge, undecodable } = await decodeFiles(kept);
    setDecoding(false);

    // A file that cannot be decoded is only reported when nothing else survived: in a multi-pick
    // the review opens with the rest and the bad one is simply left out (Rule 2, Rule 13).
    const problem =
      tooLarge > 0
        ? "That photo is over 10 MB. Please pick a smaller one."
        : undecodable > 0 && photos.length === 0
          ? "That file isn't an image we can use."
          : null;
    if (problem !== null) setNotice({ tone: "error", text: problem });
    else if (dropped > 0)
      setNotice({ tone: "info", text: `Only ${limit} more photo${limit === 1 ? " fits" : "s fit"}.` });

    // One photo goes to the cropper, several to the batch review, none does nothing (Rule 9).
    if (pickRoute(photos.length) !== "none") setPending(photos);
  }

  function put(index: number, picked: PickedPhoto) {
    const previous = slots[index]?.picked;
    if (previous) release(previous);
    // A new image replaces whatever the slot held, an existing photo included.
    apply(
      slots.map((slot, i) => (i === index ? { picked, existingUrl: null } : slot)),
      true,
    );
  }

  /** The canvas can refuse to encode (no context, or an image too large for it to draw). */
  function encodeFailed() {
    setNotice({ tone: "error", text: "That file isn't an image we can use." });
  }

  async function onCropped(box: CropBox) {
    const photo = pending[0];
    if (!photo || target === null) return;
    setEncoding(true);
    try {
      put(target, await encodeCrop(photo, box));
    } catch {
      encodeFailed();
    } finally {
      setEncoding(false);
      release(photo);
      setPending([]);
    }
  }

  async function onBatchConfirmed(cards: readonly BatchCard[]) {
    setEncoding(true);
    try {
      const picked = await Promise.all(cards.map((card) => encodeCrop(card.photo, card.box)));
      apply(commitBatch(slots, picked, batchTargetSlots(slots, target)), true);
    } catch {
      encodeFailed();
    } finally {
      setEncoding(false);
      pending.forEach(release);
      setPending([]);
    }
  }

  function discardPending() {
    pending.forEach(release);
    setPending([]);
  }

  // The cells that are waiting on a decode: the free ones a multi-pick would fill, or the tapped
  // one when it already holds a photo ("Change Image", where there are no target slots).
  const targets = batchTargetSlots(slots, target);
  const decodingSlots = targets.length > 0 ? targets : target === null ? [] : [target];

  const grid = slotCount === 1 ? "flex justify-center" : "grid grid-cols-3 gap-3";
  const everySlotFree = slots.every((slot) => slot.picked === null && slot.existingUrl === null);

  return (
    <div className="flex flex-col gap-3">
      {notice && (
        <Banner tone={notice.tone} action={undefined}>
          {notice.text}
        </Banner>
      )}

      {coverSuggestion && everySlotFree && (
        <button
          type="button"
          disabled={disabled}
          onClick={() =>
            apply(
              slots.map((slot, i) => (i === 0 ? { picked: null, existingUrl: coverSuggestion.url } : slot)),
              true,
            )
          }
          className="rounded-xl border border-hairline bg-fill px-3.5 py-3 text-left text-sm font-semibold text-fg-body transition-colors hover:bg-fill-hover disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          {coverSuggestion.label}
        </button>
      )}

      <div className={grid}>
        {slots.map((slot, index) => (
          <div key={index} className={slotCount === 1 ? "w-24" : undefined}>
            {decoding && decodingSlots.includes(index) ? (
              <Skeleton className="aspect-[1/1.3] w-full rounded-2xl" />
            ) : (
              <PhotoSlot
                index={index}
                slot={slot}
                count={slotCount}
                disabled={disabled || decoding}
                dragging={dragging}
                onPick={pick}
                onMove={(from, to) => {
                  setDragging(null);
                  apply(moveSlot(slots, from, to), true);
                }}
                onDelete={(i) => {
                  const picked = slots[i]?.picked;
                  if (picked) release(picked);
                  apply(clearSlot(slots, i), true);
                }}
                onDragStart={setDragging}
                onDragEnd={() => setDragging(null)}
              />
            )}
          </div>
        ))}
      </div>

      <input
        ref={fileInput}
        type="file"
        // What may be picked; everything is re-encoded to JPEG before it is uploaded.
        accept={ALLOWED_IMAGE_TYPES.join(",")}
        multiple={slotCount > 1}
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = ""; // so the same file can be picked again
          if (files.length > 0) void onFiles(files);
        }}
      />

      {pending.length === 1 && pending[0] && (
        <ImageCropper photo={pending[0]} busy={encoding} onCancel={discardPending} onCropped={(box) => void onCropped(box)} />
      )}
      {pending.length > 1 && (
        <BatchReview
          photos={pending}
          busy={encoding}
          onCancel={discardPending}
          onConfirm={(cards) => void onBatchConfirmed(cards)}
        />
      )}
    </div>
  );
}

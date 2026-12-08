// The photo picker's slot model, ported from iOS `PhotoPickerViewModel`
// (`Components/PhotosView/ViewModel/PhotoPickerViewModel.swift`).
// Pure: no React, no DOM, no fetch. `slots.test.ts` covers every rule.
//
// A slot holds either a newly picked image, or a photo already on S3, or nothing. The picker is
// generic over the picked value so the rules can be tested without a Blob.

/** iOS hardcodes six slots in every path (PhotoPickerViewModel.swift:51, :57, :60, :118). */
export const DEFAULT_SLOT_COUNT = 6;

export type Slot<T> = {
  /** A newly picked image, cropped but not uploaded. */
  picked: T | null;
  /** A photo already uploaded, shown when editing an entity. */
  existingUrl: string | null;
};

export function emptySlots<T>(count: number = DEFAULT_SLOT_COUNT): Array<Slot<T>> {
  return Array.from({ length: count }, () => ({ picked: null, existingUrl: null }));
}

/** Free means neither a picked image nor an existing URL (PhotoPickerViewModel.swift:111-113). */
export function isSlotFree<T>(slot: Slot<T>): boolean {
  return slot.picked === null && slot.existingUrl === null;
}

/**
 * Fills slots from the first `count` existing URLs in order and leaves the rest empty; URLs beyond
 * `count` are dropped (iOS `loadExistingURLs`, PhotoPickerViewModel.swift:63-68, `urls.prefix(6)`).
 * The caller resets its dirty flag alongside this, as iOS does.
 */
export function loadExistingUrls<T>(urls: readonly string[], count: number = DEFAULT_SLOT_COUNT): Array<Slot<T>> {
  const slots = emptySlots<T>(count);
  urls.slice(0, count).forEach((url, i) => {
    slots[i] = { picked: null, existingUrl: url };
  });
  return slots;
}

/**
 * Which slots a multi-pick fills, in order: the tapped slot first, then on round the modulus,
 * keeping only the free ones. Empty when the tapped slot is already filled, so picking several onto
 * a filled slot fills nothing (iOS `batchTargetSlots`, PhotoPickerViewModel.swift:116-119).
 */
export function batchTargetSlots<T>(slots: ReadonlyArray<Slot<T>>, start: number | null): number[] {
  if (start === null || start < 0 || start >= slots.length) return [];
  const first = slots[start];
  if (first === undefined || !isSlotFree(first)) return [];
  return slots
    .map((_, i) => (start + i) % slots.length)
    .filter((index) => {
      const slot = slots[index];
      return slot !== undefined && isSlotFree(slot);
    });
}

/**
 * How many photos the person may pick at once. iOS hands this to the system picker, which enforces
 * it; the browser cannot, so the caller drops the extras instead
 * (iOS `selectionLimit`, PhotoPickerViewModel.swift:121).
 */
export function selectionLimit<T>(slots: ReadonlyArray<Slot<T>>, start: number | null): number {
  return Math.max(batchTargetSlots(slots, start).length, 1);
}

/**
 * Moves one slot and shifts the rest: a plain remove-then-insert at `to`, which is what SwiftUI's
 * `move(fromOffsets:toOffset:)` with iOS's offset arithmetic comes to
 * (iOS `moveSlot`, PhotoPickerViewModel.swift:70-75). The picked image and the existing URL travel
 * together, because they are one slot here.
 */
export function moveSlot<T>(slots: ReadonlyArray<Slot<T>>, from: number, to: number): Array<Slot<T>> {
  if (from === to || from < 0 || to < 0 || from >= slots.length || to >= slots.length) return [...slots];
  const next = [...slots];
  const [moved] = next.splice(from, 1);
  if (moved === undefined) return [...slots];
  next.splice(to, 0, moved);
  return next;
}

/**
 * Empties a slot, leaving the gap in place rather than compacting
 * (iOS `clearSlot`, PhotoPickerViewModel.swift:77-81).
 */
export function clearSlot<T>(slots: ReadonlyArray<Slot<T>>, index: number): Array<Slot<T>> {
  if (index < 0 || index >= slots.length) return [...slots];
  return slots.map((slot, i) => (i === index ? { picked: null, existingUrl: null } : slot));
}

/** At least one photo across picked and existing (iOS `hasAnyPhoto`, PhotoPickerViewModel.swift:84-86). */
export function hasAnyPhoto<T>(slots: ReadonlyArray<Slot<T>>): boolean {
  return slots.some((slot) => !isSlotFree(slot));
}

/** At least one newly picked image (iOS `imageIsSelected`, PhotoPickerViewModel.swift:306-308). */
export function hasPickedPhoto<T>(slots: ReadonlyArray<Slot<T>>): boolean {
  return slots.some((slot) => slot.picked !== null);
}

/**
 * Whether the consumer's Save should be enabled: a new image, or a delete or reorder since the
 * photos were loaded. A reorder that happens to restore the original order still counts, because
 * iOS tracks the fact of a reorder, not the resulting order
 * (iOS `hasPhotoChanges`, PhotoPickerViewModel.swift:89).
 */
export function hasPhotoChanges<T>(slots: ReadonlyArray<Slot<T>>, dirty: boolean): boolean {
  return hasPickedPhoto(slots) || dirty;
}

/**
 * Pairs the reviewed photos with their target slots, in order, stopping at the shorter list: extra
 * photos are discarded and extra free slots stay empty
 * (iOS `commitBatch`, PhotoPickerViewModel.swift:139-143, a `zip`).
 */
export function commitBatch<T>(
  slots: ReadonlyArray<Slot<T>>,
  photos: readonly T[],
  targets: readonly number[],
): Array<Slot<T>> {
  const next = [...slots];
  const pairs = Math.min(photos.length, targets.length);
  for (let i = 0; i < pairs; i += 1) {
    const target = targets[i];
    const photo = photos[i];
    if (target === undefined || photo === undefined) continue;
    const slot = next[target];
    if (slot === undefined) continue;
    next[target] = { picked: photo, existingUrl: slot.existingUrl };
  }
  return next;
}

/**
 * The photo URLs to save, walking slots in index order: an uploaded new image contributes its URL,
 * an untouched slot its existing URL, an empty slot nothing. The result is dense, with no gaps.
 * A picked image with no URL means its upload failed, and the whole save is abandoned rather than
 * submitting a half-saved set (iOS `resolveOrderedPhotos`, PhotoPickerViewModel.swift:92-104).
 */
export function resolveOrder<T>(
  slots: ReadonlyArray<Slot<T>>,
  uploadedUrl: (picked: T) => string | null,
): { ok: true; urls: string[] } | { ok: false; failedSlot: number } {
  const urls: string[] = [];
  for (const [index, slot] of slots.entries()) {
    if (slot.picked !== null) {
      const url = uploadedUrl(slot.picked);
      if (url === null) return { ok: false, failedSlot: index };
      urls.push(url);
    } else if (slot.existingUrl !== null) {
      urls.push(slot.existingUrl);
    }
  }
  return { ok: true, urls };
}

/**
 * How a pick is handled: one photo goes to the single cropper, several to the batch review, none is
 * ignored (iOS `handlePicked`, PhotoPickerViewModel.swift:128-137).
 */
export function pickRoute(decodedCount: number): "none" | "crop" | "batch" {
  if (decodedCount <= 0) return "none";
  return decodedCount === 1 ? "crop" : "batch";
}

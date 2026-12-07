// Cases from ios-port/media/SPEC.md § Acceptance criteria. iOS has no unit test for the picker,
// so each case cites the Swift line it was read from instead.
import { describe, expect, it } from "vitest";
import {
  batchTargetSlots,
  clearSlot,
  commitBatch,
  DEFAULT_SLOT_COUNT,
  emptySlots,
  hasAnyPhoto,
  hasPhotoChanges,
  isSlotFree,
  loadExistingUrls,
  moveSlot,
  pickRoute,
  resolveOrder,
  selectionLimit,
} from "./slots";

/** A picker whose picked images are plain strings, so the rules can be read at a glance. */
function slotsOf(spec: ReadonlyArray<string | null>, existing: ReadonlyArray<string | null> = []) {
  return spec.map((picked, i) => ({ picked, existingUrl: existing[i] ?? null }));
}

const url = (n: number) => `https://togeda-post-photos.s3.eu-central-1.amazonaws.com/p${n}.jpeg`;

describe("the slot count", () => {
  // PhotoPickerViewModel.swift:51 — [nil, nil, nil, nil, nil, nil]
  it("is six by default", () => {
    expect(DEFAULT_SLOT_COUNT).toBe(6);
    expect(emptySlots()).toHaveLength(6);
  });

  it("is configurable, for the one-photo pickers", () => {
    expect(emptySlots(1)).toHaveLength(1);
  });

  it("starts with every slot free", () => {
    expect(emptySlots().every(isSlotFree)).toBe(true);
  });
});

describe("isSlotFree", () => {
  // PhotoPickerViewModel.swift:111-113
  it("is false with a picked image, false with an existing URL, true only when empty", () => {
    expect(isSlotFree({ picked: "a", existingUrl: null })).toBe(false);
    expect(isSlotFree({ picked: null, existingUrl: url(1) })).toBe(false);
    expect(isSlotFree({ picked: "a", existingUrl: url(1) })).toBe(false);
    expect(isSlotFree({ picked: null, existingUrl: null })).toBe(true);
  });
});

describe("loadExistingUrls", () => {
  // PhotoPickerViewModel.swift:63-68 — urls.prefix(6)
  it("fills slots in order and leaves the rest empty", () => {
    const slots = loadExistingUrls([url(1), url(2)]);
    expect(slots.map((s) => s.existingUrl)).toEqual([url(1), url(2), null, null, null, null]);
    expect(slots.every((s) => s.picked === null)).toBe(true);
  });

  it("keeps the first six and drops the rest", () => {
    const slots = loadExistingUrls([1, 2, 3, 4, 5, 6, 7, 8].map(url));
    expect(slots).toHaveLength(6);
    expect(slots.map((s) => s.existingUrl)).toEqual([1, 2, 3, 4, 5, 6].map(url));
  });

  it("handles no URLs at all", () => {
    expect(loadExistingUrls([]).every(isSlotFree)).toBe(true);
  });
});

describe("resolveOrder", () => {
  // PhotoPickerViewModel.swift:92-104
  it("is dense and in slot order, mixing new and existing photos", () => {
    const slots = slotsOf(["new", null, null], [null, null, url(9)]);
    const result = resolveOrder(slots, () => url(1));
    expect(result).toEqual({ ok: true, urls: [url(1), url(9)] });
  });

  it("skips empty slots rather than leaving holes", () => {
    const slots = slotsOf([null, null, null], [url(1), null, url(2)]);
    expect(resolveOrder(slots, () => null)).toEqual({ ok: true, urls: [url(1), url(2)] });
  });

  it("prefers the picked image when a slot holds both", () => {
    const slots = slotsOf(["new"], [url(9)]);
    expect(resolveOrder(slots, () => url(1))).toEqual({ ok: true, urls: [url(1)] });
  });

  // PhotoPickerViewModel.swift:96 — `guard let url … else { return false }`
  it("abandons the save on the first failed upload, with no partial result", () => {
    const slots = slotsOf(["ok", "bad"], [url(9), null]);
    const result = resolveOrder(slots, (picked) => (picked === "bad" ? null : url(1)));
    expect(result).toEqual({ ok: false, failedSlot: 1 });
  });

  it("gives an empty list when there are no photos", () => {
    expect(resolveOrder(emptySlots<string>(), () => null)).toEqual({ ok: true, urls: [] });
  });
});

describe("hasPhotoChanges", () => {
  // PhotoPickerViewModel.swift:89 — imageIsSelected() || photosDirty
  it("is false straight after loading the existing photos", () => {
    expect(hasPhotoChanges(loadExistingUrls([url(1)]), false)).toBe(false);
  });

  it("is true once a photo is picked", () => {
    expect(hasPhotoChanges(slotsOf(["new"]), false)).toBe(true);
  });

  it("is true after a delete", () => {
    const loaded = loadExistingUrls<string>([url(1), url(2)]);
    expect(hasPhotoChanges(clearSlot(loaded, 0), true)).toBe(true);
  });

  it("stays true after a reorder that restores the original order", () => {
    const loaded = loadExistingUrls<string>([url(1), url(2)]);
    const there = moveSlot(loaded, 0, 1);
    const back = moveSlot(there, 1, 0);
    expect(back.map((s) => s.existingUrl)).toEqual(loaded.map((s) => s.existingUrl));
    // iOS sets photosDirty on the move itself, not on the resulting order.
    expect(hasPhotoChanges(back, true)).toBe(true);
  });
});

describe("batchTargetSlots", () => {
  // PhotoPickerViewModel.swift:116-119
  it("is empty when the tapped slot is already filled", () => {
    const slots = slotsOf([null, "b", null, null, null, null]);
    expect(batchTargetSlots(slots, 1)).toEqual([]);
  });

  it("is empty when the tapped slot holds an existing photo", () => {
    const slots = loadExistingUrls<string>([url(1)]);
    expect(batchTargetSlots(slots, 0)).toEqual([]);
  });

  it("wraps from the tapped slot through the free ones", () => {
    // Slots 1 and 4 filled, slot 3 tapped — the worked example in the spec.
    const slots = slotsOf([null, "b", null, null, "e", null]);
    expect(batchTargetSlots(slots, 3)).toEqual([3, 5, 0, 2]);
  });

  it("is every slot in order when nothing is filled and the first is tapped", () => {
    expect(batchTargetSlots(emptySlots<string>(), 0)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it("wraps right round when the last slot is tapped", () => {
    expect(batchTargetSlots(emptySlots<string>(), 5)).toEqual([5, 0, 1, 2, 3, 4]);
  });

  it("is empty for no tapped slot or one out of range", () => {
    expect(batchTargetSlots(emptySlots<string>(), null)).toEqual([]);
    expect(batchTargetSlots(emptySlots<string>(), 6)).toEqual([]);
    expect(batchTargetSlots(emptySlots<string>(), -1)).toEqual([]);
  });
});

describe("selectionLimit", () => {
  // PhotoPickerViewModel.swift:121 — max(batchTargetSlots.count, 1)
  it("is the number of free targets", () => {
    const slots = slotsOf([null, "b", null, null, "e", null]);
    expect(selectionLimit(slots, 3)).toBe(4);
  });

  it("is never below one, even with no targets at all", () => {
    const slots = slotsOf(["a", "b", "c", "d", "e", "f"]);
    expect(selectionLimit(slots, 0)).toBe(1);
  });
});

describe("commitBatch", () => {
  // PhotoPickerViewModel.swift:139-143 — zip(batchItems, batchTargetSlots)
  it("fills the targets in order", () => {
    const slots = emptySlots<string>();
    const next = commitBatch(slots, ["p1", "p2"], [3, 5, 0, 2]);
    expect(next.map((s) => s.picked)).toEqual([null, null, null, "p1", null, "p2"]);
  });

  it("discards photos beyond the targets", () => {
    const next = commitBatch(emptySlots<string>(), ["p1", "p2", "p3", "p4", "p5"], [0, 1]);
    expect(next.map((s) => s.picked)).toEqual(["p1", "p2", null, null, null, null]);
  });

  it("leaves surplus targets empty", () => {
    const next = commitBatch(emptySlots<string>(), ["p1"], [0, 1, 2, 3]);
    expect(next.map((s) => s.picked)).toEqual(["p1", null, null, null, null, null]);
  });

  it("keeps a slot's existing URL alongside the new image", () => {
    const slots = loadExistingUrls<string>([url(1)]);
    const next = commitBatch(slots, ["p1"], [0]);
    expect(next[0]).toEqual({ picked: "p1", existingUrl: url(1) });
  });

  it("changes nothing with no targets", () => {
    const next = commitBatch(emptySlots<string>(), ["p1"], []);
    expect(next.every(isSlotFree)).toBe(true);
  });
});

describe("moveSlot", () => {
  // PhotoPickerViewModel.swift:70-75 — SwiftUI's move offsets come to remove-then-insert at `to`.
  it("moves a slot forward", () => {
    const slots = slotsOf(["a", "b", "c", "d"]);
    expect(moveSlot(slots, 0, 2).map((s) => s.picked)).toEqual(["b", "c", "a", "d"]);
  });

  it("moves a slot backward", () => {
    const slots = slotsOf(["a", "b", "c", "d"]);
    expect(moveSlot(slots, 3, 1).map((s) => s.picked)).toEqual(["a", "d", "b", "c"]);
  });

  it("moves the picked image and the existing URL together", () => {
    const slots = slotsOf(["a", null], [null, url(2)]);
    const next = moveSlot(slots, 1, 0);
    expect(next[0]).toEqual({ picked: null, existingUrl: url(2) });
    expect(next[1]).toEqual({ picked: "a", existingUrl: null });
  });

  it("changes nothing when from and to are the same, or out of range", () => {
    const slots = slotsOf(["a", "b", "c"]);
    expect(moveSlot(slots, 1, 1).map((s) => s.picked)).toEqual(["a", "b", "c"]);
    expect(moveSlot(slots, 5, 0).map((s) => s.picked)).toEqual(["a", "b", "c"]);
    expect(moveSlot(slots, 0, -1).map((s) => s.picked)).toEqual(["a", "b", "c"]);
  });

  it("keeps the slot count", () => {
    expect(moveSlot(emptySlots<string>(), 0, 5)).toHaveLength(6);
  });
});

describe("clearSlot", () => {
  // PhotoPickerViewModel.swift:77-81
  it("leaves a gap rather than compacting", () => {
    const slots = slotsOf(["a", "b", "c"]);
    expect(clearSlot(slots, 1).map((s) => s.picked)).toEqual(["a", null, "c"]);
  });

  it("clears the picked image and the existing URL together", () => {
    const slots = slotsOf(["a"], [url(1)]);
    expect(clearSlot(slots, 0)[0]).toEqual({ picked: null, existingUrl: null });
  });

  it("ignores an index out of range", () => {
    const slots = slotsOf(["a"]);
    expect(clearSlot(slots, 7).map((s) => s.picked)).toEqual(["a"]);
  });
});

describe("hasAnyPhoto", () => {
  // PhotoPickerViewModel.swift:84-86
  it("is true with only an existing photo", () => {
    expect(hasAnyPhoto(loadExistingUrls([url(1)]))).toBe(true);
  });

  it("is true with only a picked photo", () => {
    expect(hasAnyPhoto(slotsOf(["a", null]))).toBe(true);
  });

  it("is false when everything is empty", () => {
    expect(hasAnyPhoto(emptySlots<string>())).toBe(false);
  });
});

describe("pickRoute", () => {
  // PhotoPickerViewModel.swift:128-137
  it("sends one photo to the cropper and several to the batch review", () => {
    expect(pickRoute(1)).toBe("crop");
    expect(pickRoute(2)).toBe("batch");
    expect(pickRoute(6)).toBe("batch");
  });

  it("ignores a pick that decoded nothing", () => {
    expect(pickRoute(0)).toBe("none");
  });
});

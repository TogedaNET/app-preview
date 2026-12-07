// Cases from ios-port/media/SPEC.md § Acceptance criteria, with the expected values worked out from
// the Swift arithmetic in CropView.swift and BatchCropView.swift.
import { describe, expect, it } from "vitest";
import {
  clampCropBox,
  CROP_ASPECT,
  CROP_HEIGHT,
  CROP_WIDTH,
  cropOutputSize,
  defaultCropBox,
} from "./crop";

describe("the crop size", () => {
  // Constants/GeneralData.swift:10-11
  it("is iOS's 600 × 1000, a 3:5 portrait", () => {
    expect(CROP_WIDTH).toBe(600);
    expect(CROP_HEIGHT).toBe(1000);
    expect(CROP_ASPECT).toBe(0.6);
  });
});

describe("defaultCropBox", () => {
  // BatchCropView.swift:20-27
  it("centres horizontally in a photo wider than 3:5, keeping the full height", () => {
    expect(defaultCropBox({ width: 2000, height: 1000 })).toEqual({
      x: 700,
      y: 0,
      width: 600,
      height: 1000,
    });
  });

  it("centres vertically in a photo taller than 3:5, keeping the full width", () => {
    expect(defaultCropBox({ width: 600, height: 2000 })).toEqual({
      x: 0,
      y: 500,
      width: 600,
      height: 1000,
    });
  });

  it("covers a photo that is already 3:5 exactly", () => {
    expect(defaultCropBox({ width: 600, height: 1000 })).toEqual({
      x: 0,
      y: 0,
      width: 600,
      height: 1000,
    });
  });

  it("floors the box rather than rounding, so it never spills over the edge", () => {
    // 999 / 1000 = 0.999 > 0.6, so height is kept: floor(1000 × 0.6) = 600, x = floor(399 / 2) = 199.
    const box = defaultCropBox({ width: 999, height: 1000 });
    expect(box).toEqual({ x: 199, y: 0, width: 600, height: 1000 });
    expect(box.x + box.width).toBeLessThanOrEqual(999);
  });

  it("floors an odd overflow on the vertical axis too", () => {
    // 500 / 999 = 0.5005 ≤ 0.6, so width is kept: floor(500 / 0.6) = 833, y = floor(166 / 2) = 83.
    const box = defaultCropBox({ width: 500, height: 999 });
    expect(box).toEqual({ x: 0, y: 83, width: 500, height: 833 });
    expect(box.y + box.height).toBeLessThanOrEqual(999);
  });

  it("keeps the 3:5 shape within a pixel for a landscape photo", () => {
    const box = defaultCropBox({ width: 4032, height: 3024 });
    expect(box).toEqual({ x: 1109, y: 0, width: 1814, height: 3024 });
    expect(Math.abs(box.width / box.height - CROP_ASPECT)).toBeLessThan(0.001);
  });

  it("is nothing for a photo with no size", () => {
    expect(defaultCropBox({ width: 0, height: 0 })).toEqual({ x: 0, y: 0, width: 0, height: 0 });
    expect(defaultCropBox({ width: -10, height: 100 })).toEqual({ x: 0, y: 0, width: 0, height: 0 });
  });
});

describe("cropOutputSize", () => {
  // CropView.swift:22-46 — the smaller of the two ratios.
  it("writes an exact 3:5 crop out at 600 × 1000", () => {
    expect(cropOutputSize({ width: 1800, height: 3000 })).toEqual({ width: 600, height: 1000 });
  });

  it("scales a larger 3:5 crop down to it", () => {
    expect(cropOutputSize({ width: 1200, height: 2000 })).toEqual({ width: 600, height: 1000 });
  });

  it("upscales a crop smaller than 600 × 1000, as iOS does", () => {
    expect(cropOutputSize({ width: 300, height: 500 })).toEqual({ width: 600, height: 1000 });
  });

  it("fits a wider-than-3:5 region by its width", () => {
    // 600/2000 = 0.3 < 1000/1000 = 1, so 0.3 wins.
    expect(cropOutputSize({ width: 2000, height: 1000 })).toEqual({ width: 600, height: 300 });
  });

  it("fits a taller-than-3:5 region by its height", () => {
    // 1000/2000 = 0.5 < 600/600 = 1, so 0.5 wins.
    expect(cropOutputSize({ width: 600, height: 2000 })).toEqual({ width: 300, height: 1000 });
  });

  it("never exceeds the bound on either side", () => {
    for (const size of [
      { width: 4032, height: 3024 },
      { width: 1, height: 9000 },
      { width: 9000, height: 1 },
    ]) {
      const out = cropOutputSize(size);
      expect(out.width).toBeLessThanOrEqual(CROP_WIDTH);
      expect(out.height).toBeLessThanOrEqual(CROP_HEIGHT);
    }
  });

  it("is nothing for a region with no size", () => {
    expect(cropOutputSize({ width: 0, height: 500 })).toEqual({ width: 0, height: 0 });
  });
});

describe("clampCropBox", () => {
  it("leaves a box that already fits alone", () => {
    const box = { x: 10, y: 20, width: 300, height: 500 };
    expect(clampCropBox(box, { width: 1000, height: 1000 })).toEqual(box);
  });

  it("pulls a box back inside when it overhangs the right or bottom edge", () => {
    expect(clampCropBox({ x: 900, y: 900, width: 300, height: 500 }, { width: 1000, height: 1000 })).toEqual({
      x: 700,
      y: 500,
      width: 300,
      height: 500,
    });
  });

  it("shrinks a box larger than the photo and pins it to the origin", () => {
    expect(clampCropBox({ x: 50, y: 50, width: 3000, height: 4000 }, { width: 600, height: 1000 })).toEqual({
      x: 0,
      y: 0,
      width: 600,
      height: 1000,
    });
  });

  it("pulls a negative origin back to zero", () => {
    expect(clampCropBox({ x: -40, y: -40, width: 100, height: 100 }, { width: 600, height: 1000 })).toEqual({
      x: 0,
      y: 0,
      width: 100,
      height: 100,
    });
  });

  it("keeps the default box of any photo unchanged", () => {
    for (const photo of [
      { width: 2000, height: 1000 },
      { width: 600, height: 2000 },
      { width: 999, height: 1000 },
      { width: 4032, height: 3024 },
    ]) {
      const box = defaultCropBox(photo);
      expect(clampCropBox(box, photo)).toEqual(box);
    }
  });
});

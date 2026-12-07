// Cases from ios-port/media/SPEC.md § Acceptance criteria, worked out from ImageHelpers.swift and
// ChatViewModel.resizeImage.
import { describe, expect, it } from "vitest";
import {
  CHAT_MAX_HEIGHT,
  downsampledSize,
  EVIDENCE_MAX_HEIGHT,
  heightCappedSize,
  JPEG_QUALITY,
  MAX_PIXEL_SIZE,
} from "./encode";

describe("the encode bounds", () => {
  // ImageHelpers.swift:42-52, PhotoPickerViewModel.swift:247, ChatViewModel.swift:233,
  // ReportEvidenceViewModel.swift:40
  it("match iOS", () => {
    expect(MAX_PIXEL_SIZE).toBe(2048);
    expect(JPEG_QUALITY).toBe(0.9);
    expect(CHAT_MAX_HEIGHT).toBe(1000);
    expect(EVIDENCE_MAX_HEIGHT).toBe(1500);
  });
});

describe("downsampledSize", () => {
  it("scales a photo past the bound by its longest side, aspect kept", () => {
    expect(downsampledSize({ width: 4000, height: 3000 })).toEqual({ width: 2048, height: 1536 });
  });

  it("works off the height when the photo is portrait", () => {
    expect(downsampledSize({ width: 3000, height: 4000 })).toEqual({ width: 1536, height: 2048 });
  });

  it("leaves a photo already inside the bound alone, and never scales it up", () => {
    expect(downsampledSize({ width: 800, height: 600 })).toEqual({ width: 800, height: 600 });
    expect(downsampledSize({ width: 2048, height: 2048 })).toEqual({ width: 2048, height: 2048 });
  });

  it("brings a photo one pixel over the bound back to it", () => {
    expect(downsampledSize({ width: 2049, height: 2049 })).toEqual({ width: 2048, height: 2048 });
  });

  it("keeps a very wide photo at least a pixel tall after rounding", () => {
    // 12000 × 400 → ratio 2048/12000: height rounds to 68, not to 0.
    expect(downsampledSize({ width: 12000, height: 400 })).toEqual({ width: 2048, height: 68 });
  });

  it("honours a caller's own bound", () => {
    expect(downsampledSize({ width: 4000, height: 3000 }, 1000)).toEqual({ width: 1000, height: 750 });
  });

  it("is nothing for a photo with no size", () => {
    expect(downsampledSize({ width: 0, height: 0 })).toEqual({ width: 0, height: 0 });
    expect(downsampledSize({ width: 100, height: -1 })).toEqual({ width: 0, height: 0 });
  });
});

describe("heightCappedSize", () => {
  it("scales a tall image down to the cap, aspect kept", () => {
    expect(heightCappedSize({ width: 800, height: 2000 }, CHAT_MAX_HEIGHT)).toEqual({
      width: 400,
      height: 1000,
    });
  });

  it("leaves a shorter image alone, and never scales it up", () => {
    expect(heightCappedSize({ width: 800, height: 600 }, CHAT_MAX_HEIGHT)).toEqual({ width: 800, height: 600 });
    expect(heightCappedSize({ width: 800, height: 1000 }, CHAT_MAX_HEIGHT)).toEqual({ width: 800, height: 1000 });
  });

  it("caps report evidence at its own taller bound", () => {
    expect(heightCappedSize({ width: 3000, height: 4500 }, EVIDENCE_MAX_HEIGHT)).toEqual({
      width: 1000,
      height: 1500,
    });
  });

  it("caps a square image at the evidence bound", () => {
    expect(heightCappedSize({ width: 3000, height: 3000 }, EVIDENCE_MAX_HEIGHT)).toEqual({
      width: 1500,
      height: 1500,
    });
  });

  it("lands exactly on the cap, whatever the rounding does to the width", () => {
    const out = heightCappedSize({ width: 999, height: 3001 }, 1000);
    expect(out.height).toBe(1000);
    expect(out.width).toBe(333);
  });

  it("is nothing for an image with no size", () => {
    expect(heightCappedSize({ width: 0, height: 2000 }, 1000)).toEqual({ width: 0, height: 0 });
  });
});

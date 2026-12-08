"use client";

import { useState } from "react";
import { ImageViewer } from "~/components/ui/ImageViewer";

// An event photo is landscape-ish in a wide column; a profile photo keeps iOS's 2:3 portrait
// (`ProfileView.swift:42`, a frame 1.5 screen-widths tall), shortened from `md` so it doesn't
// swallow the whole reading column.
const HERO_ASPECT = {
  event: "aspect-4/5 md:aspect-9/13",
  profile: "aspect-2/3 md:aspect-4/5",
} as const;

interface Props {
  images: string[];
  alt: string;
  /** The hero's shape. Default "event". */
  aspect?: keyof typeof HERO_ASPECT;
}

/**
 * The event and club pages' photos: a hero, a thumbnail strip, and `ImageViewer` over them.
 *
 * The viewer replaced this component's own lightbox in ticket 1.3, which changes two things on
 * purpose: paging stops at the ends instead of wrapping, as on iOS, and the dots give way to the
 * viewer's counter and download button.
 */
export default function ImageGallery({ images, alt, aspect = "event" }: Props) {
  const [openAt, setOpenAt] = useState<string | null>(null);

  if (images.length === 0) return null;

  const heroImage = images[0];
  const thumbnails = images.slice(1);

  return (
    <>
      <button
        type="button"
        onClick={() => heroImage !== undefined && setOpenAt(heroImage)}
        aria-label="Open photo 1 full screen"
        className="mx-auto block w-full max-w-125 cursor-zoom-in overflow-hidden rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus md:mx-0 md:max-w-none"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={heroImage}
          alt={alt}
          className={`w-full object-cover object-center transition-transform hover:scale-[1.02] ${HERO_ASPECT[aspect]}`}
        />
      </button>

      {thumbnails.length > 0 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {thumbnails.map((src, i) => (
            <button
              key={src}
              type="button"
              onClick={() => setOpenAt(src)}
              aria-label={`Open photo ${i + 2} full screen`}
              className="shrink-0 cursor-zoom-in rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                alt=""
                className="h-16 w-16 rounded-xl object-cover opacity-80 transition-opacity hover:opacity-100"
              />
            </button>
          ))}
        </div>
      )}

      {openAt !== null && <ImageViewer urls={images} openAt={openAt} onClose={() => setOpenAt(null)} />}
    </>
  );
}

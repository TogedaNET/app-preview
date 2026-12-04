"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "~/components/ui/Icon";

interface Props {
  images: string[];
  alt: string;
}

export default function ImageGallery({ images, alt }: Props) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const close = useCallback(() => setLightboxIndex(null), []);
  const prev = useCallback(() =>
    setLightboxIndex((i) => (i === null ? null : (i - 1 + images.length) % images.length)), [images.length]);
  const next = useCallback(() =>
    setLightboxIndex((i) => (i === null ? null : (i + 1) % images.length)), [images.length]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowLeft") prev();
      if (e.key === "ArrowRight") next();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [lightboxIndex, close, prev, next]);

  if (images.length === 0) return null;

  const heroImage = images[0];
  const thumbnails = images.slice(1);

  return (
    <>
      {/* Hero image */}
      <button
        onClick={() => setLightboxIndex(0)}
        className="max-w-125 mx-auto md:max-w-none md:mx-0 block w-full overflow-hidden rounded-2xl cursor-zoom-in outline-none focus:outline-none"
      >
        <img
          src={heroImage}
          alt={alt}
          className="aspect-4/5 md:aspect-9/13 w-full object-cover object-center transition-transform hover:scale-[1.02]"
        />
      </button>

      {/* Thumbnails */}
      {thumbnails.length > 0 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {thumbnails.map((src, i) => (
            <button
              key={i}
              onClick={() => setLightboxIndex(i + 1)}
              className="shrink-0 cursor-zoom-in outline-none focus:outline-none"
            >
              <img
                src={src}
                alt=""
                className="h-16 w-16 rounded-xl object-cover opacity-80 hover:opacity-100 transition-opacity"
              />
            </button>
          ))}
        </div>
      )}

      {/* Lightbox — portalled to document.body to escape any clipping/stacking context */}
      {lightboxIndex !== null && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-scrim/90"
          onClick={close}
        >
          {/* Close */}
          <button
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-fill-strong text-fg hover:bg-fill-strong-hover"
            onClick={close}
          >
            <Icon name="x-mark" className="h-5 w-5" strokeWidth={2} />
          </button>

          {/* Prev */}
          {images.length > 1 && (
            <button
              className="absolute left-4 flex h-10 w-10 items-center justify-center rounded-full bg-fill-strong text-fg hover:bg-fill-strong-hover"
              onClick={(e) => { e.stopPropagation(); prev(); }}
            >
              <Icon name="chevron-left" className="h-5 w-5" strokeWidth={2} />
            </button>
          )}

          {/* Image */}
          <img
            src={images[lightboxIndex]}
            alt={alt}
            className="max-h-[90vh] max-w-[90vw] rounded-xl object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />

          {/* Next */}
          {images.length > 1 && (
            <button
              className="absolute right-4 flex h-10 w-10 items-center justify-center rounded-full bg-fill-strong text-fg hover:bg-fill-strong-hover"
              onClick={(e) => { e.stopPropagation(); next(); }}
            >
              <Icon name="chevron-right" className="h-5 w-5" strokeWidth={2} />
            </button>
          )}

          {/* Dots */}
          {images.length > 1 && (
            <div className="absolute bottom-6 flex gap-2">
              {images.map((_, i) => (
                <button
                  key={i}
                  onClick={(e) => { e.stopPropagation(); setLightboxIndex(i); }}
                  className={`h-2 w-2 rounded-full transition-colors ${i === lightboxIndex ? "bg-primary" : "bg-fg/40"}`}
                />
              ))}
            </div>
          )}
        </div>,
        document.body
      )}
    </>
  );
}

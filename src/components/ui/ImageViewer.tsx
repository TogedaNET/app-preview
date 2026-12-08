"use client";

// The full-screen photo viewer. Ported from iOS `ImageViewer`
// (`Components/ImageViewer/ImageViewer.swift`): a pager over a fixed list with a counter, a
// download button and a drag-down dismissal.
//
// Paging does not wrap: the first and last photos are the ends (Rule 36). The web lightbox this
// replaces did wrap, which is the one behaviour change (SPEC § Adaptation decisions).
//
// It lives here, not in `features/media/`, because `components/entity/ImageGallery` uses it and
// `components/` may not import `features/` (CLAUDE.md § Architecture, import rules).

import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "./Icon";
import { SheetFrame } from "./Sheet";
import { Skeleton } from "./Skeleton";
import { mediaApi } from "~/lib/app-api/media";
import { photoFileName } from "~/lib/media/photos";

/** How far a vertical drag must go to dismiss, up or down alike (ImageViewer.swift:56-58). */
const DISMISS_PX = 200;
/** A horizontal drag shorter than this is a tap, not a page turn. */
const PAGE_PX = 50;
/** "Saved" stays this long (ImageViewer.swift:89-93). */
const SAVED_MS = 1500;

const CHROME_BUTTON =
  "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-fill-strong text-fg backdrop-blur-sm transition-colors hover:bg-fill-strong-hover disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus";

export function ImageViewer({
  urls,
  openAt = null,
  onClose,
}: {
  urls: readonly string[];
  /** The photo that was activated, found by its URL; anything else opens at the first (Rule 34). */
  openAt?: string | null;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(() => {
    const found = openAt === null ? -1 : urls.indexOf(openAt);
    return found >= 0 ? found : 0;
  });
  /** The photo whose bitmap is ready, not a flag: a flag would still read `true` on the first
   *  render after a page turn, showing the next photo before it has decoded. */
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [brokenUrls, setBrokenUrls] = useState<readonly string[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const titleId = useId();

  const url = urls[index];
  const broken = url !== undefined && brokenUrls.includes(url);
  const loaded = url !== undefined && loadedUrl === url;

  // The last download's result is no longer about the photo on screen.
  useEffect(() => {
    setSaved(false);
    setError(null);
  }, [index]);

  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(false), SAVED_MS);
    return () => clearTimeout(timer);
  }, [saved]);

  function page(by: number) {
    // No wrapping: clamped at both ends (Rule 36).
    setIndex((current) => Math.min(Math.max(current + by, 0), urls.length - 1));
  }

  /** Always the photo on screen, never the one the viewer opened on (Rule 39). */
  async function download() {
    if (url === undefined) return;
    setSaving(true);
    setError(null);
    try {
      // S3 has no CORS configuration, so the bytes come through our own origin.
      const res = await mediaApi.photo(url, { download: true });
      if (!res.ok) {
        setError("Couldn't download this photo.");
        return;
      }
      const href = URL.createObjectURL(res.data);
      const link = document.createElement("a");
      link.href = href;
      link.download = photoFileName(url);
      document.body.append(link);
      link.click();
      link.remove();
      // Revoked on a delay: Safari drops a download whose blob URL goes away too soon.
      setTimeout(() => URL.revokeObjectURL(href), SAVED_MS);
      setSaved(true);
    } catch {
      setError("Couldn't download this photo.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <SheetFrame labelledBy={titleId} onClose={onClose} size="full">
      <div
        // SheetFrame moves focus here on open, so the arrow keys are live before anything is tabbed to.
        tabIndex={-1}
        data-autofocus
        className="flex min-h-0 flex-1 flex-col outline-none"
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") page(1);
          else if (e.key === "ArrowLeft") page(-1);
          else return;
          e.preventDefault();
        }}
        onPointerDown={(e) => {
          if (e.pointerType === "touch") drag.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          const start = drag.current;
          drag.current = null;
          if (!start) return;
          const dx = e.clientX - start.x;
          const dy = e.clientY - start.y;
          // More sideways than vertical is paging; a long vertical drag either way dismisses,
          // as on iOS (Rule 37).
          if (Math.abs(dx) > Math.abs(dy)) {
            if (Math.abs(dx) > PAGE_PX) page(dx < 0 ? 1 : -1);
          } else if (Math.abs(dy) > DISMISS_PX) {
            onClose();
          }
        }}
      >
        <div className="flex items-center gap-2 px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <button type="button" onClick={onClose} aria-label="Close" className={CHROME_BUTTON}>
            <Icon name="x-mark" className="h-4.5 w-4.5" strokeWidth={2} />
          </button>
          <h2 id={titleId} className="min-w-0 flex-1 text-center text-sm font-semibold text-fg">
            {index + 1} / {urls.length}
          </h2>
          <button
            type="button"
            onClick={() => void download()}
            disabled={saving || broken}
            aria-label="Download photo"
            aria-busy={saving || undefined}
            className={CHROME_BUTTON}
          >
            <Icon name="arrow-down-tray" className="h-4.5 w-4.5" strokeWidth={2} />
          </button>
        </div>

        <div className="relative flex min-h-0 flex-1 items-center justify-center p-4">
          {broken || url === undefined ? (
            <p className="text-sm text-fg-muted">Couldn&apos;t load this photo.</p>
          ) : (
            <>
              {!loaded && <Skeleton className="absolute inset-8 rounded-2xl" />}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                key={url}
                src={url}
                alt={`Photo ${index + 1} of ${urls.length}`}
                draggable={false}
                onLoad={() => setLoadedUrl(url)}
                onError={() => setBrokenUrls((all) => [...all, url])}
                className={`max-h-full max-w-full object-contain select-none motion-safe:transition-opacity ${loaded ? "opacity-100" : "opacity-0"}`}
              />
            </>
          )}

          {index > 0 && (
            <button
              type="button"
              onClick={() => page(-1)}
              aria-label="Previous photo"
              className={`absolute left-3 hidden sm:flex ${CHROME_BUTTON}`}
            >
              <Icon name="chevron-left" className="h-5 w-5" strokeWidth={2} />
            </button>
          )}
          {index < urls.length - 1 && (
            <button
              type="button"
              onClick={() => page(1)}
              aria-label="Next photo"
              className={`absolute right-3 hidden sm:flex ${CHROME_BUTTON}`}
            >
              <Icon name="chevron-right" className="h-5 w-5" strokeWidth={2} />
            </button>
          )}
        </div>

        <div
          aria-live="polite"
          className="flex min-h-10 items-center justify-center px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-sm"
        >
          {error !== null && <span className="text-red-300">{error}</span>}
          {error === null && saved && (
            <span className="flex items-center gap-1.5 text-emerald-300">
              <Icon name="check" className="h-4 w-4" strokeWidth={2} />
              Saved
            </span>
          )}
        </div>
      </div>
    </SheetFrame>
  );
}

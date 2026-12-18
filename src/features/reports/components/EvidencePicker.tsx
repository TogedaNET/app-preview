"use client";

import { useRef } from "react";
import { Banner } from "~/components/ui/Banner";
import { Icon } from "~/components/ui/Icon";
import { Spinner } from "~/components/ui/Spinner";
import { ALLOWED_IMAGE_TYPES } from "~/lib/media/photos";
import { MAX_EVIDENCE } from "~/lib/validation/report";
import type { Evidence } from "../hooks/useEvidence";

/**
 * The photo strip on a report that takes evidence (iOS `ReportEvidencePicker`): thumbnails, an Add
 * tile while fewer than ten are attached, a spinner on each one while it uploads and a warning on
 * one that failed.
 *
 * Add is disabled while a pick is in flight, which iOS allows: it is the repo's own picker pattern
 * (`PhotosStep`), and it removes a race for free.
 */
export function EvidencePicker({ evidence }: { evidence: Evidence }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const { photos, notice, busy, anyFailed, full } = evidence;

  return (
    <div>
      <p className="text-xs leading-relaxed text-fg-muted">
        You can attach up to {MAX_EVIDENCE} photos as image evidence. For video evidence, please email us at{" "}
        <a
          href="mailto:info@togeda.net"
          className="font-semibold text-fg underline underline-offset-2 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          info@togeda.net
        </a>
        .
      </p>

      <ul className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]" aria-label="Attached photos">
        {photos.map((photo) => (
          <li key={photo.id} className="relative h-17.5 w-17.5 shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL, not a remote image */}
            <img src={photo.src} alt="" className="h-full w-full rounded-xl border border-hairline object-cover" />
            {photo.url === null && !photo.failed && (
              <span className="absolute inset-0 flex items-center justify-center rounded-xl bg-scrim/60">
                <Spinner />
              </span>
            )}
            {photo.failed && (
              <span className="absolute inset-0 flex items-center justify-center rounded-xl bg-scrim/60">
                <Icon name="exclamation-triangle" className="h-5 w-5 text-red-400" label="Upload failed" strokeWidth={2} />
              </span>
            )}
            <button
              type="button"
              onClick={() => evidence.remove(photo.id)}
              aria-label="Remove photo"
              className="absolute -top-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full border border-hairline bg-surface text-fg transition-colors hover:bg-fill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <Icon name="x-mark" className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
          </li>
        ))}

        {!full && (
          <li className="shrink-0">
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              disabled={busy}
              className="flex h-17.5 w-17.5 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-hairline-strong text-fg-muted transition-colors hover:bg-fill disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <Icon name="plus" className="h-5 w-5" strokeWidth={2} />
              <span className="text-xs font-semibold">Add</span>
            </button>
          </li>
        )}
      </ul>

      <input
        ref={fileInput}
        type="file"
        accept={ALLOWED_IMAGE_TYPES.join(",")}
        multiple
        className="sr-only"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length > 0) void evidence.add(files);
        }}
      />

      {busy && (
        <p aria-live="polite" className="mt-1 text-xs text-fg-muted">
          Uploading photos…
        </p>
      )}

      {notice && (
        <div className="mt-2">
          <Banner tone={notice.tone === "error" ? "error" : "info"}>{notice.text}</Banner>
        </div>
      )}

      {anyFailed && !busy && (
        <div className="mt-2">
          <Banner
            tone="error"
            action={
              <button
                type="button"
                onClick={() => void evidence.retry()}
                className="text-xs font-semibold text-fg underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                Try again
              </button>
            }
          >
            Couldn&apos;t upload every photo. One that stays unsent is left out of your report.
          </Banner>
        </div>
      )}
    </div>
  );
}

// The state of a set of photo uploads: per item, and for the set as a whole.
// Ported from iOS `ReportEvidenceViewModel` (`Core/Report/ViewModel/ReportEvidenceViewModel.swift`),
// the one place iOS tracks uploads per item, plus commit `c437c3e` ("keep a failed album one
// message to retry without re-uploading the images that worked").
// Pure: no React, no fetch. `upload-state.test.ts` covers every rule.
//
// Cancel has no iOS counterpart — iOS shows one boolean and cannot cancel — and is a web addition
// (ticket 1.3). There is no per-byte progress: `fetch` cannot report how much of a request body has
// gone out, and the one alternative, XMLHttpRequest, would need its own copy of the 401 handling in
// `lib/app-api/core.ts`. A 600 × 1000 JPEG is small enough that per-item state and a count of the
// photos that are up say everything a bar would.

export type UploadItemStatus = "queued" | "uploading" | "done" | "failed" | "cancelled";

export type UploadItem = {
  id: string;
  status: UploadItemStatus;
  /** The final S3 URL, set only once the item is done. */
  url: string | null;
};

export type UploadListStatus = "idle" | "running" | "done" | "partly-failed" | "failed" | "cancelled";

export function queued(ids: readonly string[]): UploadItem[] {
  return ids.map((id) => ({ id, status: "queued", url: null }));
}

/**
 * The set's state. `partly-failed` is the one that matters to the UI: some photos are up, some are
 * not, and only the failures may be retried.
 */
export function listStatus(items: readonly UploadItem[]): UploadListStatus {
  if (items.length === 0) return "idle";
  if (items.some((item) => item.status === "queued" || item.status === "uploading")) return "running";
  const done = items.filter((item) => item.status === "done").length;
  const failed = items.filter((item) => item.status === "failed").length;
  if (failed > 0) return done > 0 ? "partly-failed" : "failed";
  if (items.some((item) => item.status === "cancelled")) return "cancelled";
  return "done";
}

/**
 * The URLs of the photos that made it, in the order the items were given — never in the order they
 * finished. A failed item contributes nothing rather than leaving a hole
 * (iOS `uploadedURLs`, ReportEvidenceViewModel.swift:26).
 */
export function uploadedUrls(items: readonly UploadItem[]): string[] {
  return items.flatMap((item) => (item.status === "done" && item.url !== null ? [item.url] : []));
}

/** How many photos are up, for "3 of 6" and for a bar over the whole set. */
export function doneCount(items: readonly UploadItem[]): number {
  return items.filter((item) => item.status === "done").length;
}

/** The items a retry re-sends: the failed ones, and nothing else (commit `c437c3e`). */
export function failedIds(items: readonly UploadItem[]): string[] {
  return items.filter((item) => item.status === "failed").map((item) => item.id);
}

/**
 * Puts the failed items back in the queue and leaves every finished one alone, so a retry never
 * re-uploads a photo that already worked (iOS ReportEvidenceViewModel.swift:42-45, commit `c437c3e`).
 */
export function retryFailed(items: readonly UploadItem[]): UploadItem[] {
  return items.map((item) => (item.status === "failed" ? { ...item, status: "queued", url: null } : item));
}

/**
 * Cancels what has not finished. Items already done keep their URLs, because those photos are on
 * S3 whatever the person does next.
 */
export function cancelPending(items: readonly UploadItem[]): UploadItem[] {
  return items.map((item) =>
    item.status === "queued" || item.status === "uploading" ? { ...item, status: "cancelled" } : item,
  );
}

export function markUploading(items: readonly UploadItem[], id: string): UploadItem[] {
  return items.map((item) => (item.id === id ? { ...item, status: "uploading" } : item));
}

export function markDone(items: readonly UploadItem[], id: string, url: string): UploadItem[] {
  return items.map((item) => (item.id === id ? { ...item, status: "done", url } : item));
}

export function markFailed(items: readonly UploadItem[], id: string): UploadItem[] {
  return items.map((item) => (item.id === id ? { ...item, status: "failed", url: null } : item));
}

// Cases from ios-port/media/SPEC.md § Acceptance criteria. The retry rules come from iOS
// `ReportEvidenceViewModel` and commit `c437c3e`; cancel is web-only (ticket 1.3).
import { describe, expect, it } from "vitest";
import {
  cancelPending,
  doneCount,
  failedIds,
  listStatus,
  markDone,
  markFailed,
  markUploading,
  queued,
  retryFailed,
  uploadedUrls,
  type UploadItem,
} from "./upload-state";

const url = (id: string) => `https://togeda-post-photos.s3.eu-central-1.amazonaws.com/WEB_${id}.jpeg`;

/** A short way to write a set of items in a given state. */
function items(...spec: Array<Partial<UploadItem> & { id: string }>): UploadItem[] {
  return spec.map((one) => ({ status: "queued", url: null, ...one }));
}

const done = (id: string) => ({ id, status: "done" as const, url: url(id) });

describe("queued", () => {
  it("starts every item queued, with no URL", () => {
    expect(queued(["a", "b"])).toEqual([
      { id: "a", status: "queued", url: null },
      { id: "b", status: "queued", url: null },
    ]);
  });

  it("gives an empty list for no ids", () => {
    expect(queued([])).toEqual([]);
  });
});

describe("listStatus", () => {
  it("is idle with nothing to upload", () => {
    expect(listStatus([])).toBe("idle");
  });

  it("is running while anything is queued or uploading", () => {
    expect(listStatus(items({ id: "a" }))).toBe("running");
    expect(listStatus(items({ id: "a", status: "uploading" }))).toBe("running");
    expect(listStatus(items(done("a"), { id: "b" }))).toBe("running");
  });

  it("is done when every item made it", () => {
    expect(listStatus(items(done("a"), done("b")))).toBe("done");
  });

  it("is failed when every item failed", () => {
    expect(listStatus(items({ id: "a", status: "failed" }, { id: "b", status: "failed" }))).toBe("failed");
  });

  it("is partly-failed when some made it and some did not", () => {
    expect(listStatus(items(done("a"), { id: "b", status: "failed" }))).toBe("partly-failed");
  });

  it("counts a failure even next to a cancelled item, because only failures may be retried", () => {
    expect(listStatus(items({ id: "a", status: "cancelled" }, { id: "b", status: "failed" }))).toBe("failed");
  });

  it("is cancelled when nothing failed and something was cancelled", () => {
    expect(listStatus(items(done("a"), { id: "b", status: "cancelled" }))).toBe("cancelled");
  });
});

describe("uploadedUrls", () => {
  it("is in the items' own order, not the order they finished", () => {
    // c finished first, then a, then b: the result is still a, b, c.
    let list = queued(["a", "b", "c"]);
    list = markDone(list, "c", url("c"));
    list = markDone(list, "a", url("a"));
    list = markDone(list, "b", url("b"));
    expect(uploadedUrls(list)).toEqual([url("a"), url("b"), url("c")]);
  });

  it("skips a failed item rather than leaving a hole", () => {
    const list = items(done("a"), { id: "b", status: "failed" }, done("c"));
    expect(uploadedUrls(list)).toEqual([url("a"), url("c")]);
  });

  it("leaves out anything not done", () => {
    const list = items({ id: "a" }, { id: "b", status: "uploading" }, { id: "c", status: "cancelled" });
    expect(uploadedUrls(list)).toEqual([]);
  });
});

describe("retryFailed", () => {
  it("re-queues only the failed items and keeps the finished ones as they are", () => {
    const list = items(done("a"), { id: "b", status: "failed" }, { id: "c", status: "cancelled" });
    const next = retryFailed(list);
    expect(next[0]).toEqual(done("a"));
    expect(next[1]).toEqual({ id: "b", status: "queued", url: null });
    expect(next[2]).toEqual({ id: "c", status: "cancelled", url: null });
  });

  it("re-sends exactly the two that failed out of four", () => {
    const list = items(done("a"), { id: "b", status: "failed" }, done("c"), { id: "d", status: "failed" });
    expect(listStatus(list)).toBe("partly-failed");
    expect(failedIds(list)).toEqual(["b", "d"]);
    expect(failedIds(retryFailed(list))).toEqual([]);
  });

  it("ends in done once the retried items succeed", () => {
    const list = retryFailed(items(done("a"), { id: "b", status: "failed" }));
    expect(listStatus(list)).toBe("running");
    expect(uploadedUrls(list)).toEqual([url("a")]);
    const finished = markDone(markUploading(list, "b"), "b", url("b"));
    expect(listStatus(finished)).toBe("done");
    expect(uploadedUrls(finished)).toEqual([url("a"), url("b")]);
  });

  it("changes nothing when nothing failed", () => {
    const list = items(done("a"));
    expect(retryFailed(list)).toEqual(list);
    expect(failedIds(list)).toEqual([]);
  });
});

describe("cancelPending", () => {
  it("cancels what has not finished and leaves the finished URLs in place", () => {
    const list = items(done("a"), { id: "b", status: "uploading" }, { id: "c" });
    const next = cancelPending(list);
    expect(next[0]).toEqual(done("a"));
    expect(next[1]).toEqual({ id: "b", status: "cancelled", url: null });
    expect(next[2]).toEqual({ id: "c", status: "cancelled", url: null });
    expect(uploadedUrls(next)).toEqual([url("a")]);
    expect(listStatus(next)).toBe("cancelled");
  });

  it("leaves a failed item failed, so it can still be retried", () => {
    expect(cancelPending(items({ id: "a", status: "failed" }))[0]?.status).toBe("failed");
  });
});

describe("the per-item marks", () => {
  it("move one item along and leave the rest alone", () => {
    const start = queued(["a", "b"]);
    const uploading = markUploading(start, "a");
    expect(uploading[0]).toEqual({ id: "a", status: "uploading", url: null });
    expect(uploading[1]).toEqual({ id: "b", status: "queued", url: null });

    const finished = markDone(uploading, "a", url("a"));
    expect(finished[0]).toEqual(done("a"));

    const failed = markFailed(finished, "b");
    expect(failed[1]).toEqual({ id: "b", status: "failed", url: null });
  });

  it("drop a failed item's URL, so a retry cannot report the old one", () => {
    expect(markFailed(items(done("a")), "a")[0]).toEqual({ id: "a", status: "failed", url: null });
  });

  it("ignore an id that is not in the list", () => {
    const list = queued(["a"]);
    expect(markUploading(list, "zz")).toEqual(list);
    expect(markDone(list, "zz", url("zz"))).toEqual(list);
    expect(markFailed(list, "zz")).toEqual(list);
  });
});

describe("doneCount", () => {
  it("counts only the photos that are up", () => {
    expect(doneCount([])).toBe(0);
    expect(doneCount(items(done("a"), { id: "b" }))).toBe(1);
    expect(doneCount(items(done("a"), { id: "b", status: "failed" }, done("c")))).toBe(2);
    expect(doneCount(items(done("a"), done("b")))).toBe(2);
  });
});

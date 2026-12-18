"use client";

import { useEffect, useState } from "react";
import { Button } from "~/components/ui/Button";
import { Icon } from "~/components/ui/Icon";
import { Sheet } from "~/components/ui/Sheet";
import { Toast } from "~/components/ui/Toast";

/** "Copied" stays this long, as "Saved" does in the image viewer. */
const COPIED_MS = 1500;

/**
 * Sharing a link (iOS's `ShareLink` system sheet, which the web doesn't have): the address itself,
 * Copy link, and the device's own share sheet where the browser offers one.
 *
 * The shared block of ARCHITECTURE §10. Sharing into a Togeda chat is 7.7's.
 */
export function ShareSheet({ title, url, onClose }: { title: string; url: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" } | null>(null);
  const [canShare, setCanShare] = useState(false);

  // Read after mount: the server doesn't know what this browser can do.
  useEffect(() => setCanShare(typeof navigator.share === "function"), []);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setToast({ message: "Link copied", tone: "success" });
      setCopied(true);
    } catch {
      // The link stays on screen, so it can still be selected by hand.
      setToast({ message: "Couldn't copy the link.", tone: "error" });
    }
  }

  async function share() {
    try {
      await navigator.share({ url });
    } catch {
      // The person closed the share sheet, or the browser refused it: Copy link still works.
    }
  }

  return (
    <Sheet title={title} onClose={onClose} size="sm">
      <p className="rounded-xl border border-hairline bg-fill px-3.5 py-3 text-sm break-all text-fg-soft">{url}</p>

      <div className="mt-4 flex flex-col gap-2">
        <Button variant="primary" fullWidth onClick={() => void copy()}>
          <Icon name={copied ? "check" : "clipboard"} className="h-4.5 w-4.5" strokeWidth={2} />
          {copied ? "Copied" : "Copy link"}
        </Button>
        {canShare && (
          <Button variant="secondary" fullWidth onClick={() => void share()}>
            <Icon name="share" className="h-4.5 w-4.5" strokeWidth={2} />
            Share…
          </Button>
        )}
      </div>

      {toast && <Toast message={toast.message} tone={toast.tone} onDone={() => setToast(null)} />}
    </Sheet>
  );
}

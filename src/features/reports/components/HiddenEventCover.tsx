"use client";

import { useId } from "react";
import { useBack } from "~/components/layout/BackButton";
import { Banner } from "~/components/ui/Banner";
import { Button } from "~/components/ui/Button";
import { SheetFrame } from "~/components/ui/Sheet";

/**
 * What a hidden event shows instead of itself (iOS `Components/HiddenPageView.swift`): the face,
 * the explanation, Undo and Go Back.
 *
 * A full-screen sheet rather than a page cover, so focus is trapped in it and Escape cannot reveal
 * the event behind — which iOS's overlay has no way of doing. iOS's back chevron and its Go Back
 * are one action, so there is one button for it here.
 */
export function HiddenEventCover({
  onUndo,
  undoing,
  error,
}: {
  onUndo: () => void;
  undoing: boolean;
  /** The undo failed; the cover stays, as it does on iOS. */
  error: string | null;
}) {
  const titleId = useId();
  const bodyId = useId();
  const goBack = useBack("/");

  return (
    // Nothing dismisses it but Undo or Go Back: Escape would reveal the event.
    <SheetFrame labelledBy={titleId} describedBy={bodyId} onClose={goBack} dismissible={false} size="full">
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
        <span aria-hidden className="text-5xl">
          🫥
        </span>
        <h2 id={titleId} className="text-xl font-semibold text-fg">
          Hidden Event!
        </h2>
        <p id={bodyId} className="max-w-sm text-sm leading-relaxed text-fg-muted">
          This event won&rsquo;t appear to you in the feed again. Changed your mind? Use the undo button below.
        </p>
        {error && (
          <div className="w-full max-w-sm text-left">
            <Banner tone="error">{error}</Banner>
          </div>
        )}
        <div className="mt-2 flex w-full max-w-xs flex-col gap-2">
          <Button fullWidth size="lg" loading={undoing} loadingLabel="Undoing…" onClick={onUndo}>
            Undo
          </Button>
          <Button fullWidth size="lg" variant="secondary" onClick={goBack} disabled={undoing}>
            Go Back
          </Button>
        </div>
      </div>
    </SheetFrame>
  );
}

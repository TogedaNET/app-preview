"use client";

import { Icon } from "~/components/ui/Icon";
import { Spinner } from "~/components/ui/Spinner";
import { useEventJoin } from "./EventJoinProvider";

const PRIMARY =
  "flex w-full items-center justify-center gap-2 rounded-2xl border border-transparent bg-white px-5 py-4 text-base font-bold text-stone-900 transition-all hover:bg-stone-100 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60";
const TILE =
  "flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/8 px-5 py-4 text-base font-semibold text-stone-300";

/** The event page's main action (iOS EventView.bottomBar): it opens the event sheet, or says why not. */
function MainAction() {
  const { button, loading, preparing, checkingArrival, open, confirmArrival } = useEventJoin();

  if (loading) {
    // Same size as the button it becomes, so nothing moves when it loads.
    return (
      <div role="status" className={`${TILE} motion-safe:animate-pulse`}>
        <Spinner className="h-4 w-4 text-white" />
        <span className="text-stone-300">Loading…</span>
      </div>
    );
  }
  switch (button.kind) {
    case "ended":
      return <div className={TILE}>Ended</div>;
    case "removed":
      return (
        <div className={TILE}>
          <Icon name="user-minus" className="h-5 w-5 text-red-300" strokeWidth={2} />
          Removed
        </div>
      );
    // aria-disabled rather than disabled while working, so the button keeps focus and the sheet can
    // hand it back when it closes. A second press does nothing either way.
    case "confirmArrival":
      return (
        <button
          type="button"
          aria-disabled={checkingArrival || undefined}
          aria-busy={checkingArrival || undefined}
          onClick={checkingArrival ? undefined : confirmArrival}
          className={`${PRIMARY} aria-disabled:cursor-not-allowed aria-disabled:opacity-60`}
        >
          {checkingArrival ? <Spinner label="Checking your location" /> : "Confirm Arrival"}
        </button>
      );
    case "sheet":
      return (
        <button
          type="button"
          aria-disabled={preparing || undefined}
          aria-busy={preparing || undefined}
          onClick={preparing ? undefined : open}
          className={`${PRIMARY} aria-disabled:cursor-not-allowed aria-disabled:opacity-60`}
        >
          {preparing ? <Spinner label={button.label} /> : button.label}
        </button>
      );
  }
}

/** The removed user's caption: why there's no Join (iOS EventView, above the bottom bar). */
function RemovedCaption() {
  const { removedCaption } = useEventJoin();
  if (!removedCaption) return null;
  return <p className="text-xs leading-relaxed text-stone-400">{removedCaption}</p>;
}

/** In the page column, from `md` up (the bar takes over on phones). */
export function EventJoinButton() {
  return (
    <div className="hidden flex-col gap-2 md:flex">
      <RemovedCaption />
      <MainAction />
    </div>
  );
}

/** The phone's sticky bottom bar. */
export function EventJoinBar() {
  const { event } = useEventJoin();
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-stone-950/90 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-md md:hidden">
      <div className="mx-auto flex max-w-xl flex-col gap-2">
        <RemovedCaption />
        <div className="flex items-center gap-3">
          <div className="flex min-w-0 shrink-0 flex-col">
            {event.participantsCount > 0 && (
              <span className="text-xs text-stone-400">
                <span className="font-semibold text-white">{event.participantsCount.toLocaleString("en-GB")}</span> going
              </span>
            )}
            <span className="text-xs text-stone-500">Open in Togeda app</span>
          </div>
          <div className="min-w-0 flex-1">
            <MainAction />
          </div>
        </div>
      </div>
    </div>
  );
}

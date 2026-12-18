"use client";

import { Icon } from "~/components/ui/Icon";
import { Spinner } from "~/components/ui/Spinner";
import type { LocationAccess } from "../hooks/useMyLocation";

const CONTROL =
  "rounded-full border border-hairline bg-surface/90 p-3 text-fg backdrop-blur transition-colors hover:bg-elevated disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus";

/**
 * The stack in the bottom-right corner (iOS's control stack): refetch what is on screen, and centre
 * the map on where you are. The map neither rotates nor tilts, so iOS's compass and pitch toggle
 * have nothing to do here; Google's own zoom control sits above them.
 *
 * Locate asks the browser for a position only when it is pressed, and is disabled with its reason
 * when the browser has already refused (CLAUDE.md § Product rules).
 */
export function MapControls({
  loading,
  locating,
  access,
  onRefresh,
  onLocate,
}: {
  loading: boolean;
  locating: boolean;
  access: LocationAccess;
  onRefresh: () => void;
  onLocate: () => void;
}) {
  const locationOff = access === "off";
  return (
    <div className="pointer-events-none absolute right-4 bottom-4 z-20 flex flex-col items-end gap-3">
      {locationOff && (
        <p className="pointer-events-auto max-w-56 rounded-xl border border-hairline bg-surface/90 px-3 py-2 text-xs text-fg-muted backdrop-blur">
          Location is off, so the map can&rsquo;t show where you are. Turn it on for this site in your browser
          settings.
        </p>
      )}
      <button
        type="button"
        onClick={onRefresh}
        disabled={loading}
        aria-label="Refresh events"
        className={`pointer-events-auto ${CONTROL}`}
      >
        {loading ? <Spinner className="h-5 w-5" /> : <Icon name="arrow-path" className="h-5 w-5" />}
      </button>
      <button
        type="button"
        onClick={onLocate}
        disabled={locationOff || locating}
        aria-label={locationOff ? "Location is off" : "Show my location"}
        className={`pointer-events-auto ${CONTROL}`}
      >
        {locating ? <Spinner className="h-5 w-5" /> : <Icon name="viewfinder-circle" className="h-5 w-5" />}
      </button>
    </div>
  );
}

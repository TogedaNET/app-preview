"use client";

import { useQuery } from "@tanstack/react-query";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { type LocationAccess, useMyLocation } from "~/hooks/useMyLocation";
import type { CityPlace } from "~/lib/app-api/types/places";
import { cityAtQuery } from "~/lib/query/places";
import { useSession } from "~/lib/session/SessionProvider";
import {
  addRecent,
  type FeedLocation,
  type Point,
  readFeedLocation,
  readRecents,
  saveFeedLocation,
  saveRecents,
  shouldRename,
  withoutRecent,
} from "../logic/feed-location";

export type FeedLocationValue = {
  /** The stored selection has been read. Until then the feeds hold their first request (SPEC D4). */
  ready: boolean;
  /** What the person picked, or null while they have picked nothing. */
  saved: FeedLocation | null;
  /** Cities picked before, newest first, five at most. */
  recents: CityPlace[];
  /** The latest position, kept in memory only — never stored, never sent anywhere but the lookup. */
  fix: Point | null;
  /** The city the fix was named as, null while that is unknown. */
  currentPlace: CityPlace | null;
  /** The fix could not be named, so the UI stops saying "Locating…" (`currentPlaceLookupFailed`). */
  currentFailed: boolean;
  /** A position is being taken, or the one we have is being named. */
  locating: boolean;
  /** Whether the browser will let us take a position at all, read without prompting. */
  access: LocationAccess;
  select: (location: FeedLocation) => void;
  /**
   * The Current location press: asks the browser, and switches the feeds to it only once a position
   * really arrives. A refusal leaves the selection alone and turns `access` to "off", so the sheet
   * shows the "Location is off" bubble instead of a row that cannot work.
   */
  chooseCurrentLocation: () => Promise<boolean>;
  removeRecent: (place: CityPlace) => void;
  clearRecents: () => void;
};

const FeedLocationContext = createContext<FeedLocationValue | null>(null);

/**
 * Where the feeds are centred (iOS `FeedLocationStore`, an environment object on `MainTabView`).
 * Mounted once around the app shell, so the choice survives a move from the feed to the map; it is
 * a context rather than a module singleton because a global store would outlive the person who made
 * the choice (CLAUDE.md § State, SPEC D1).
 *
 * The selection and the recents are in `localStorage`; **a position never is**. Reading storage
 * cannot happen while the page is rendered on the server, so it happens on mount and `ready` says
 * when the answer is in.
 */
export function FeedLocationProvider({ children }: { children: ReactNode }) {
  const { key } = useSession();
  const location = useMyLocation();
  const { locate, granted } = location;

  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState<FeedLocation | null>(null);
  const [recents, setRecents] = useState<CityPlace[]>([]);
  const [fix, setFix] = useState<Point | null>(null);
  /** The city we named, with the point it was named for: the 1 km rule measures from it. */
  const [named, setNamed] = useState<{ point: Point; place: CityPlace } | null>(null);
  /** The point being named right now (iOS `namingLocation`). */
  const [naming, setNaming] = useState<Point | null>(null);
  const [currentFailed, setFailed] = useState(false);

  // Mount, and every sign-in or sign-out: storage is this browser's, and sign-out empties it.
  useEffect(() => {
    setSaved(readFeedLocation());
    setRecents(readRecents());
    setFix(null);
    setNamed(null);
    setNaming(null);
    setFailed(false);
    setReady(true);
  }, [key]);

  const takeFix = useCallback(async () => {
    const here = await locate();
    if (here) setFix(here);
    return here;
  }, [locate]);

  /**
   * Current location was chosen earlier and the browser already has a standing grant, so the
   * position can be taken without anybody meeting a prompt (SPEC D3). Nothing is asked for when the
   * person has picked a city, or picked nothing at all.
   */
  const asked = useRef<string | null>(null);
  useEffect(() => {
    if (!ready || !granted || fix !== null || saved?.kind !== "current") return;
    if (asked.current === key) return;
    asked.current = key;
    void takeFix();
  }, [ready, granted, fix, saved, key, takeFix]);

  // A fresh position is named only once the person has moved a kilometre (iOS `updateGPS`).
  useEffect(() => {
    if (!fix) return;
    if (!shouldRename(fix, { named: named?.point ?? null, naming })) return;
    setNaming(fix);
  }, [fix, named, naming]);

  const lookup = useQuery(cityAtQuery(naming));
  const { isSuccess, isError, data } = lookup;
  useEffect(() => {
    if (!naming) return;
    if (isSuccess) {
      if (data) {
        setNamed({ point: naming, place: data });
        setFailed(false);
      } else {
        // Google knows nothing at that point; a later fix elsewhere may still be named.
        setFailed((failed) => failed || named === null);
      }
      setNaming(null);
    } else if (isError) {
      setFailed((failed) => failed || named === null);
      setNaming(null);
    }
  }, [naming, isSuccess, isError, data, named]);

  const select = useCallback((next: FeedLocation) => {
    setSaved(next);
    saveFeedLocation(next);
    if (next.kind === "place") {
      setRecents((kept) => {
        const updated = addRecent(kept, next.place);
        saveRecents(updated);
        return updated;
      });
    }
  }, []);

  const chooseCurrentLocation = useCallback(async () => {
    const here = await takeFix();
    if (!here) return false;
    select({ kind: "current" });
    return true;
  }, [takeFix, select]);

  const removeRecent = useCallback((place: CityPlace) => {
    setRecents((kept) => {
      const updated = withoutRecent(kept, place);
      saveRecents(updated);
      return updated;
    });
  }, []);

  const clearRecents = useCallback(() => {
    setRecents([]);
    saveRecents([]);
  }, []);

  const value = useMemo<FeedLocationValue>(
    () => ({
      ready,
      saved,
      recents,
      fix,
      currentPlace: named?.place ?? null,
      currentFailed,
      locating: location.locating || naming !== null,
      access: location.access,
      select,
      chooseCurrentLocation,
      removeRecent,
      clearRecents,
    }),
    [
      ready,
      saved,
      recents,
      fix,
      named,
      currentFailed,
      location.locating,
      location.access,
      naming,
      select,
      chooseCurrentLocation,
      removeRecent,
      clearRecents,
    ],
  );

  return <FeedLocationContext.Provider value={value}>{children}</FeedLocationContext.Provider>;
}

export function useFeedLocation(): FeedLocationValue {
  const value = useContext(FeedLocationContext);
  if (!value) throw new Error("useFeedLocation must be used inside FeedLocationProvider");
  return value;
}

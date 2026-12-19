"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { searchApi } from "~/lib/app-api/search";
import type { RecentSnapshot } from "~/lib/app-api/types/search";
import { clubPath, eventPath, userPath } from "~/lib/links/urls";
import { readLocalJson, removeLocal, writeLocalJson } from "~/lib/storage/local";
import { addRecent, recentsKey, recentsSchema, removeRecent } from "../logic/recents";
import { RECENT_KIND, openFailedMessage, type SearchSegment, unavailableMessage } from "../logic/segments";

export type RecentsMessage = { message: string; tone: "warning" | "error" };

/** Where a recent of this segment leads. */
const pathFor = (segment: SearchSegment, id: string): string =>
  segment === "events" ? eventPath(id) : segment === "people" ? userPath(id) : clubPath(id);

/**
 * One segment's recent searches (iOS `RecentSearchesViewModel`): the stored list, the three ways it
 * changes, and opening one.
 *
 * **Opening re-reads it first**, so something deleted is caught here instead of opening a page that
 * cannot load: a 404 drops the row with "no longer available", any other failure keeps it and says
 * to try again. One at a time, as on iOS, with the list disabled while it runs.
 *
 * The list is read on mount rather than during render: `localStorage` does not exist on the server,
 * and a first render that differs between the two is a hydration error. So the recents appear on the
 * first paint after mount, which is the same frame a person could have reacted in anyway.
 */
export function useRecentSearches(segment: SearchSegment, onMessage: (message: RecentsMessage) => void) {
  const router = useRouter();
  const [items, setItems] = useState<RecentSnapshot[]>([]);
  const [openingId, setOpeningId] = useState<string | null>(null);

  // The callbacks below read the current list without being rebuilt by every change to it.
  const live = useRef(items);
  live.current = items;
  const opening = useRef(openingId);
  opening.current = openingId;
  const notify = useRef(onMessage);
  notify.current = onMessage;

  useEffect(() => {
    setItems(readLocalJson(recentsKey(segment), recentsSchema, []));
  }, [segment]);

  const store = useCallback(
    (next: RecentSnapshot[]) => {
      setItems(next);
      // An empty list leaves nothing behind, so a device that never searches again keeps nothing.
      if (next.length === 0) removeLocal(recentsKey(segment));
      else writeLocalJson(recentsKey(segment), next);
    },
    [segment],
  );

  /** Remembers something that was just opened; re-adding moves it to the front (iOS `add`). */
  const add = useCallback((item: RecentSnapshot) => store(addRecent(live.current, item)), [store]);

  const remove = useCallback((id: string) => store(removeRecent(live.current, id)), [store]);

  /** Empties this segment only, as iOS's Clear All does. */
  const clear = useCallback(() => store([]), [store]);

  const open = useCallback(
    async (item: RecentSnapshot) => {
      if (opening.current !== null) return;
      setOpeningId(item.id);
      try {
        const answer = await searchApi.recent(RECENT_KIND[segment], item.id);
        if (answer.ok) {
          // The snapshot may have changed since it was stored: a renamed event, a new photo.
          store(addRecent(live.current, answer.data));
          router.push(pathFor(segment, item.id));
          return;
        }
        if (answer.status === 404) {
          store(removeRecent(live.current, item.id));
          notify.current({ message: unavailableMessage(segment), tone: "warning" });
          return;
        }
        notify.current({ message: openFailedMessage(segment), tone: "error" });
      } catch {
        // Offline, or the request was refused before it reached us.
        notify.current({ message: openFailedMessage(segment), tone: "error" });
      } finally {
        setOpeningId(null);
      }
    },
    [segment, router, store],
  );

  return { items, openingId, add, remove, clear, open };
}

export type RecentSearches = ReturnType<typeof useRecentSearches>;

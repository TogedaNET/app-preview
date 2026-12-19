"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { type Prepared, prepareJoin } from "~/features/event-join/hooks/prepare";
import type { FeedSearch } from "~/lib/app-api/feed";
import type { EventViewer } from "~/lib/app-api/types/events";
import type { FeedClub, FeedEvent } from "~/lib/app-api/types/feed";
import { clubPath, eventPath, shareUrl } from "~/lib/links/urls";
import { readFresh } from "~/lib/query/client";
import { clubStatusQuery } from "~/lib/query/clubs";
import { eventsFeedList } from "~/lib/query/feed";
import { refreshPagedList } from "~/lib/query/paged-list";
import { clubCardAction } from "../logic/cards";
import { openFromFeed } from "../logic/open";
import { setClubStatusInCache, setEventInCache } from "./cache";

export const OPEN_FAILED = "Couldn't open this event. Check your connection and try again.";

/** Whatever is open over the feed. One at a time, for whichever card was pressed. */
export type FeedSheet =
  | { kind: "event"; prepared: Prepared; key: number }
  | { kind: "club"; club: FeedClub; open: "join" | "manager"; key: number }
  | { kind: "share"; title: string; url: string }
  | { kind: "welcome"; event: EventViewer };

/**
 * The feed's sheets (iOS keeps one optional join model at HomeView level and hands it whichever
 * card was pressed). Pressing join reads the event again first, as `EventJoinModel.prepare` does,
 * and then opens the sheet on the page that event calls for — or goes to the event page, when the
 * sheet could not say anything useful there (SPEC rule 16).
 */
export function useFeedSheets({ where, onSignOut }: { where: FeedSearch; onSignOut: () => void }) {
  const client = useQueryClient();
  const router = useRouter();
  const [sheet, setSheet] = useState<FeedSheet | null>(null);
  const [busyEventId, setBusyEventId] = useState<string | null>(null);
  // "info" is what the filter sheet reports a removed save with (ticket 2.3); the page has one
  // toast, so its message comes through here rather than a second one of its own.
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" | "info" } | null>(null);

  const close = useCallback(() => setSheet(null), []);

  const openEvent = useCallback(
    (event: FeedEvent) => {
      if (busyEventId !== null) return;
      setBusyEventId(event.id);
      void (async () => {
        try {
          // A feed row is too narrow to build a sheet from, so there is no stale copy to fall back
          // on: a failed read says so rather than opening a sheet about an unknown event (A5).
          const prepared = await prepareJoin(client, event.id, null);
          if (prepared === null) {
            setToast({ message: OPEN_FAILED, tone: "error" });
            return;
          }
          if (openFromFeed(prepared.event, prepared.membership, new Date()) === "page") {
            router.push(eventPath(event.id));
            return;
          }
          setSheet({ kind: "event", prepared, key: Date.now() });
        } finally {
          setBusyEventId(null);
        }
      })();
    },
    [busyEventId, client, router],
  );

  /** A club needs no read: its row already carries the viewer's own standing (SPEC rule 18). */
  const openClub = useCallback(
    (club: FeedClub) => {
      const action = clubCardAction(club.status);
      if (action === "page") {
        router.push(clubPath(club.id));
        return;
      }
      setSheet({ kind: "club", club, open: action, key: Date.now() });
    },
    [router],
  );

  const share = useCallback((kind: "event" | "club", id: string, title: string) => {
    setSheet({ kind: "share", title, url: shareUrl(kind, id) });
  }, []);

  /** A fresh copy from the sheet goes onto the card it was opened from (SPEC rule 15). */
  const onEventChanged = useCallback(
    (fresh: EventViewer) => {
      setEventInCache(client, {
        id: fresh.id,
        currentUserStatus: fresh.currentUserStatus,
        participantsCount: fresh.participantsCount,
        status: fresh.status,
      });
    },
    [client],
  );

  const onJoined = useCallback(
    (fresh: EventViewer) => {
      onEventChanged(fresh);
      setSheet({ kind: "welcome", event: fresh });
    },
    [onEventChanged],
  );

  const onDeleted = useCallback(() => {
    setSheet(null);
    setToast({ message: "Event deleted", tone: "success" });
    void refreshPagedList(client, eventsFeedList(where));
  }, [client, where]);

  const onClubChanged = useCallback(
    (clubId: string) => {
      void readFresh(client, clubStatusQuery(clubId))
        .then((status) => setClubStatusInCache(client, clubId, status))
        .catch(() => undefined);
    },
    [client],
  );

  /** A paid place can only be given up through the organizer, which the event page handles. */
  const onContactOrganizer = useCallback(
    (eventId: string) => {
      setSheet(null);
      router.push(eventPath(eventId));
    },
    [router],
  );

  return {
    sheet,
    close,
    busyEventId,
    openEvent,
    openClub,
    share,
    onEventChanged,
    onJoined,
    onDeleted,
    onClubChanged,
    onContactOrganizer,
    onSignOut,
    toast,
    setToast,
  };
}

export type FeedSheetsValue = ReturnType<typeof useFeedSheets>;

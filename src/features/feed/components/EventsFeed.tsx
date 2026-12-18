"use client";

import Link from "next/link";
import { buttonClasses } from "~/components/ui/Button";
import { EmptyState } from "~/components/ui/EmptyState";
import { InfiniteList } from "~/components/lists/InfiniteList";
import { CREATE_EVENT_PATH } from "~/components/layout/nav";
import type { FeedSearch } from "~/lib/app-api/feed";
import type { FeedEvent } from "~/lib/app-api/types/feed";
import { useAwayRefresh } from "../hooks/useAwayRefresh";
import { useEventsFeed } from "../hooks/useFeeds";
import type { FeedSheetsValue } from "../hooks/useFeedSheets";
import { FeedEventCard } from "./FeedEventCard";
import { FeedGrid, FeedProblem } from "./FeedGrid";

/** iOS `EventsFeedView`: events around the viewer, newest or trending first. */
export function EventsFeed({
  where,
  sheets,
  save,
}: {
  where: FeedSearch;
  sheets: FeedSheetsValue;
  save: (event: FeedEvent) => void;
}) {
  const list = useEventsFeed(where);
  useAwayRefresh(() => void list.refresh());

  return (
    <InfiniteList
      list={list}
      label="Events near you"
      className={FeedGrid.className}
      itemKey={(event) => event.id}
      renderItem={(event) => (
        <FeedEventCard
          event={event}
          busy={sheets.busyEventId === event.id}
          onJoin={sheets.openEvent}
          onShare={(it) => sheets.share("event", it.id, it.title)}
          onSave={save}
        />
      )}
      skeleton={<FeedGrid.Skeleton />}
      failed={<FeedProblem onRetry={() => void list.refresh()} />}
      empty={
        <EmptyState
          emoji="😎"
          title="No events currently in this area."
          message="Create one yourself!"
          action={
            <Link href={CREATE_EVENT_PATH} className={buttonClasses()}>
              Create Event
            </Link>
          }
        />
      }
      lastPageLabel="No more posts"
    />
  );
}

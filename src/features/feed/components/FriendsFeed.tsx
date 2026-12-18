"use client";

import Link from "next/link";
import { Avatar } from "~/components/ui/Avatar";
import { buttonClasses } from "~/components/ui/Button";
import { EmptyState } from "~/components/ui/EmptyState";
import { InfiniteList } from "~/components/lists/InfiniteList";
import { CREATE_EVENT_PATH } from "~/components/layout/nav";
import type { FeedActivity, FeedEvent } from "~/lib/app-api/types/feed";
import { userPath } from "~/lib/links/urls";
import { activitySentence } from "../logic/activity";
import { useActivityFeed } from "../hooks/useFeeds";
import type { FeedSheetsValue } from "../hooks/useFeedSheets";
import { FeedClubCard } from "./FeedClubCard";
import { FeedEventCard } from "./FeedEventCard";
import { FeedGrid, FeedProblem } from "./FeedGrid";

/** "Marta Ivanova joined this event." — the line above the card (iOS `ActivityPostCell`). */
function ActivityLine({ activity }: { activity: FeedActivity }) {
  const name = `${activity.actor.firstName} ${activity.actor.lastName}`;
  return (
    <div className="p-3 pb-0">
      <Link
        href={userPath(activity.actor.id)}
        className="inline-flex items-center gap-2 rounded-full text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
      >
        <Avatar src={activity.actor.photo} name={name} size={32} decorative />
        <span className="font-semibold text-fg">{name}</span>
        <span className="text-fg-muted">{activitySentence(activity.type)}</span>
      </Link>
    </div>
  );
}

/** iOS `FriendsFeedView`: what the people you follow have been doing. */
export function FriendsFeed({ sheets, save }: { sheets: FeedSheetsValue; save: (event: FeedEvent) => void }) {
  const list = useActivityFeed();

  return (
    <InfiniteList
      list={list}
      label="What your friends have been doing"
      className={FeedGrid.className}
      itemKey={(activity) => activity.id}
      renderItem={(activity) =>
        activity.kind === "event" ? (
          <FeedEventCard
            event={activity.event}
            busy={sheets.busyEventId === activity.event.id}
            onJoin={sheets.openEvent}
            onShare={(it) => sheets.share("event", it.id, it.title)}
            onSave={save}
            above={<ActivityLine activity={activity} />}
          />
        ) : (
          <FeedClubCard
            club={activity.club}
            onJoin={sheets.openClub}
            onShare={(it) => sheets.share("club", it.id, it.title)}
            above={<ActivityLine activity={activity} />}
          />
        )
      }
      skeleton={<FeedGrid.Skeleton />}
      failed={<FeedProblem onRetry={() => void list.refresh()} />}
      empty={
        <EmptyState
          emoji="🥳"
          title="It seems your friends are a bit quiet right now."
          message="Why not shake things up? Create something fun and invite them to join!"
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

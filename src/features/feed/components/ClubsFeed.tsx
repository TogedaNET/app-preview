"use client";

import Link from "next/link";
import { buttonClasses } from "~/components/ui/Button";
import { EmptyState } from "~/components/ui/EmptyState";
import { InfiniteList } from "~/components/lists/InfiniteList";
import { CREATE_CLUB_PATH } from "~/components/layout/nav";
import type { FeedSearch } from "~/lib/app-api/feed";
import { useAwayRefresh } from "../hooks/useAwayRefresh";
import { useClubsFeed } from "../hooks/useFeeds";
import type { FeedSheetsValue } from "../hooks/useFeedSheets";
import { FeedClubCard } from "./FeedClubCard";
import { FeedGrid, FeedProblem } from "./FeedGrid";

/** iOS `ClubsFeedView`: clubs around the viewer, newest first. */
export function ClubsFeed({ where, sheets }: { where: FeedSearch; sheets: FeedSheetsValue }) {
  const list = useClubsFeed(where);
  useAwayRefresh(() => void list.refresh());

  return (
    <InfiniteList
      list={list}
      label="Clubs near you"
      className={FeedGrid.className}
      itemKey={(club) => club.id}
      renderItem={(club) => (
        <FeedClubCard
          club={club}
          onJoin={sheets.openClub}
          onShare={(it) => sheets.share("club", it.id, it.title)}
        />
      )}
      skeleton={<FeedGrid.Skeleton />}
      failed={<FeedProblem onRetry={() => void list.refresh()} />}
      empty={
        <EmptyState
          emoji="🗿"
          title="No clubs currently in this area."
          message="Create one yourself!"
          action={
            <Link href={CREATE_CLUB_PATH} className={buttonClasses()}>
              Create Club
            </Link>
          }
        />
      }
      lastPageLabel="No more clubs"
    />
  );
}

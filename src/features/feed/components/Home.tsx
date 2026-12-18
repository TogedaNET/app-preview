"use client";

import { useMemo, useState } from "react";
import { HomeTopBar } from "~/components/layout/HomeTopBar";
import { PageContainer } from "~/components/layout/PageContainer";
import { Tabs } from "~/components/ui/Tabs";
import { useSession } from "~/lib/session/SessionProvider";
import {
  ANY_DISTANCE,
  CLUBS_DEFAULT_SORT,
  EVENTS_DEFAULT_SORT,
} from "~/lib/app-api/schemas/feed";
import type { FeedSearch } from "~/lib/app-api/feed";
import type { FeedCentre } from "../server/feed-centre";
import { useFeedSheets } from "../hooks/useFeedSheets";
import { useSaveEvent } from "../hooks/useSaveEvent";
import { ClubsFeed } from "./ClubsFeed";
import { EventsFeed } from "./EventsFeed";
import { FeedSheets } from "./FeedSheets";
import { FriendsFeed } from "./FriendsFeed";
import { HomeRail } from "./HomeRail";

const FEEDS = [
  { id: "events", label: "Events" },
  { id: "clubs", label: "Clubs" },
  { id: "friends", label: "Friends" },
] as const;
type FeedId = (typeof FEEDS)[number]["id"];

/** The events feed's two orders (CLAUDE.md § Feed sorts); clubs and friends have one each. */
const SORTS = [
  { id: EVENTS_DEFAULT_SORT, label: "Newest" },
  { id: "TRENDING", label: "Trending" },
] as const;
type SortId = (typeof SORTS)[number]["id"];

const PANEL = "home-feed";

/**
 * Home (iOS `HomeView`): three feeds behind one switch, every card able to open its own sheet.
 *
 * iOS keeps all three feeds alive at once in a `TabView`; the web mounts one at a time, and the
 * other two keep their place in the query cache until they are asked for again.
 */
export function Home({ centre, viewerId }: { centre: FeedCentre; viewerId: string }) {
  const [feed, setFeed] = useState<FeedId>("events");
  const [sort, setSort] = useState<SortId>(EVENTS_DEFAULT_SORT);
  const { signOut } = useSession();

  const eventsWhere = useMemo<FeedSearch>(
    () => ({ latitude: centre.latitude, longitude: centre.longitude, distance: ANY_DISTANCE, sortBy: sort }),
    [centre.latitude, centre.longitude, sort],
  );
  const clubsWhere = useMemo<FeedSearch>(
    () => ({
      latitude: centre.latitude,
      longitude: centre.longitude,
      distance: ANY_DISTANCE,
      sortBy: CLUBS_DEFAULT_SORT,
    }),
    [centre.latitude, centre.longitude],
  );

  const sheets = useFeedSheets({ where: eventsWhere, onSignOut: () => void signOut() });
  const { setToast } = sheets;
  const save = useSaveEvent({ onError: (message) => setToast({ message, tone: "error" }) });

  return (
    <>
      <HomeTopBar />
      <PageContainer width="wide">
        <div className="flex gap-8 py-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Tabs items={FEEDS} value={feed} onChange={setFeed} label="Feeds" panelId={PANEL} />
              {feed === "events" && (
                <div role="group" aria-label="Order events by" className="flex items-center gap-1 text-xs font-semibold">
                  {SORTS.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={sort === option.id}
                      onClick={() => setSort(option.id)}
                      className={`rounded-full px-3 py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
                        sort === option.id ? "bg-fill-strong text-fg" : "text-fg-muted hover:bg-fill hover:text-fg"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <p className="mt-2 text-xs text-fg-muted">
              {feed === "friends" ? "What your friends have been up to" : `Around ${centre.city}`}
            </p>

            <div id={PANEL} role="tabpanel" className="mt-4">
              {feed === "events" && <EventsFeed where={eventsWhere} sheets={sheets} save={save} />}
              {feed === "clubs" && <ClubsFeed where={clubsWhere} sheets={sheets} />}
              {feed === "friends" && <FriendsFeed sheets={sheets} save={save} />}
            </div>
          </div>

          <div className="hidden xl:block">
            <HomeRail viewerId={viewerId} />
          </div>
        </div>
      </PageContainer>

      <FeedSheets sheets={sheets} />
    </>
  );
}

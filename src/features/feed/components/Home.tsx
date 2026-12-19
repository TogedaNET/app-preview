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
import { EmptyState } from "~/components/ui/EmptyState";
import Link from "next/link";
import { buttonClasses } from "~/components/ui/Button";
import type { CityPlace } from "~/lib/app-api/types/places";
import { effectiveSelection, feedCentre } from "../logic/feed-location";
import { FeedLocationButton } from "./FeedLocationButton";
import { FeedLocationSheet } from "./FeedLocationSheet";
import { useFeedLocation } from "./FeedLocationProvider";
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
 *
 * Where the feeds look is the person's own choice (ticket 2.2): `profileCity` is only where they
 * start, and `profileFailed` says their profile could not be read — a city they picked still works.
 */
export function Home({
  profileCity,
  profileFailed = false,
  viewerId,
}: {
  profileCity: CityPlace | null;
  profileFailed?: boolean;
  viewerId: string;
}) {
  const [feed, setFeed] = useState<FeedId>("events");
  const [sort, setSort] = useState<SortId>(EVENTS_DEFAULT_SORT);
  const { signOut } = useSession();
  const { ready, saved, fix } = useFeedLocation();
  const [pickingCity, setPickingCity] = useState(false);

  const selection = effectiveSelection(saved, profileCity);
  const centre = feedCentre(selection, fix, profileCity);
  const around = selection.kind === "place" ? selection.place.city : (profileCity?.city ?? "you");


  const latitude = centre?.latitude ?? 0;
  const longitude = centre?.longitude ?? 0;
  const eventsWhere = useMemo<FeedSearch>(
    () => ({ latitude, longitude, distance: ANY_DISTANCE, sortBy: sort }),
    [latitude, longitude, sort],
  );
  const clubsWhere = useMemo<FeedSearch>(
    () => ({ latitude, longitude, distance: ANY_DISTANCE, sortBy: CLUBS_DEFAULT_SORT }),
    [latitude, longitude],
  );

  const sheets = useFeedSheets({ where: eventsWhere, onSignOut: () => void signOut() });
  const { setToast } = sheets;
  const save = useSaveEvent({ onError: (message) => setToast({ message, tone: "error" }) });

  return (
    <>
      <HomeTopBar leading={<FeedLocationButton profileCity={profileCity} />} />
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

            {/* Nothing is "around" anywhere until there is a centre to be around. */}
            {(feed === "friends" || centre !== null) && (
              <p className="mt-2 text-xs text-fg-muted">
                {feed === "friends" ? "What your friends have been up to" : `Around ${around}`}
              </p>
            )}

            <div id={PANEL} role="tabpanel" className="mt-4">
              {/* The friends feed is around nobody, so it reads while the city is still unknown. */}
              {feed === "friends" && <FriendsFeed sheets={sheets} save={save} />}
              {/* Nothing is asked for until the picked city has been read back (SPEC D4). */}
              {feed !== "friends" && ready && centre === null && (
                <NoCentre
                  failed={profileFailed}
                  onChoose={() => setPickingCity(true)}
                />
              )}
              {feed === "events" && ready && centre !== null && (
                <EventsFeed where={eventsWhere} sheets={sheets} save={save} />
              )}
              {feed === "clubs" && ready && centre !== null && <ClubsFeed where={clubsWhere} sheets={sheets} />}
            </div>
          </div>

          <div className="hidden xl:block">
            <HomeRail viewerId={viewerId} />
          </div>
        </div>
      </PageContainer>

      <FeedSheets sheets={sheets} />
      {pickingCity && <FeedLocationSheet profileCity={profileCity} onClose={() => setPickingCity(false)} />}
    </>
  );
}

/**
 * No city anywhere: no profile city and nothing picked, so there is no point to search around. iOS
 * puts a sheet over the app that cannot be dismissed; the web keeps the page and offers the same
 * choice in it (SPEC D2). A profile that could not be read says so instead — trying again is what
 * fixes that one.
 */
function NoCentre({ failed, onChoose }: { failed: boolean; onChoose: () => void }) {
  return failed ? (
    <EmptyState
      emoji="👀"
      title="Couldn't load your feed"
      message="Oops! There seems to be a problem with your internet connection, and the content couldn’t load. Please check your connection and click 'Refresh' to try again."
      action={
        <button type="button" onClick={onChoose} className={buttonClasses({ variant: "secondary" })}>
          Choose a city
        </button>
      }
    />
  ) : (
    <EmptyState
      emoji="😎"
      title="We don't know where to look"
      message="Choose a city and your feed will fill up with what's happening nearby."
      action={
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button type="button" onClick={onChoose} className={buttonClasses()}>
            Choose a city
          </button>
          <Link href="/profile/edit" className={buttonClasses({ variant: "secondary" })}>
            Edit profile
          </Link>
        </div>
      }
    />
  );
}

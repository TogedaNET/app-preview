"use client";

import { useCallback, useState } from "react";
import { SearchField } from "~/components/lists/SearchField";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { Tabs } from "~/components/ui/Tabs";
import { Toast } from "~/components/ui/Toast";
import { type RecentsMessage, useRecentSearches } from "../hooks/useRecentSearches";
import { SEARCH_DEBOUNCE_MS, type SearchSegment, SEARCH_SEGMENTS } from "../logic/segments";
import { RecentSearches } from "./RecentSearches";
import { ClubResults, EventResults, PeopleResults, ResultsSkeleton } from "./SearchResults";

const PANEL = "search-results";

/**
 * Search (iOS `SearchView` over `HomeViewModel`): one box, three segments, and what you opened last
 * when the box is empty.
 *
 * iOS shows this as an overlay over the feed, reached from the magnifier in Home's nav bar. The web
 * makes it a route, because results are paged and linkable and the repo's rule is "a route for
 * anything linkable, long or paged" — the magnifier and the side nav have pointed at `/search` since
 * ticket 0.7. On a phone it still reads like iOS's overlay: the box is the top bar.
 *
 * Two pieces of state, not one. `typed` is what is in the box right now and `query` is what the
 * typing settled on a second later; the gap between them is what keeps the skeleton up while
 * somebody is still typing, instead of flashing the recents or an empty list (iOS
 * `isAwaitingResults`).
 */
export function SearchScreen({ viewerId }: { viewerId: string }) {
  const [segment, setSegment] = useState<SearchSegment>("events");
  const [typed, setTyped] = useState("");
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState<RecentsMessage | null>(null);

  const recents = useRecentSearches(segment, setMessage);
  const { add } = recents;
  const remember = useCallback(add, [add]);

  const results = { query, typed, remember };

  return (
    <>
      <TopBar
        back="/"
        leading={
          <>
            <h1 className="sr-only">Search</h1>
            <div className="min-w-0 flex-1 pr-1">
              <SearchField
                label="Search events, people and clubs"
                placeholder="Search"
                onTypingChange={setTyped}
                onQueryChange={setQuery}
                debounceMs={SEARCH_DEBOUNCE_MS}
                autoFocus
              />
            </div>
          </>
        }
      />

      <PageContainer width="wide">
        <div className="py-4">
          <Tabs items={SEARCH_SEGMENTS} value={segment} onChange={setSegment} label="What to search" panelId={PANEL} />

          <div id={PANEL} role="tabpanel" className="mt-4">
            {typed === "" ? (
              <RecentSearches segment={segment} store={recents} />
            ) : query === "" ? (
              // Typing has started but nothing has settled yet: the first second of a new search.
              <ResultsSkeleton segment={segment} />
            ) : segment === "events" ? (
              <EventResults {...results} viewerId={viewerId} />
            ) : segment === "people" ? (
              <PeopleResults {...results} />
            ) : (
              <ClubResults {...results} />
            )}
          </div>
        </div>
      </PageContainer>

      {message && <Toast message={message.message} tone={message.tone} onDone={() => setMessage(null)} />}
    </>
  );
}

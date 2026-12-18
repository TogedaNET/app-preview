// The three Home feeds as paged lists (ARCHITECTURE §5). Here rather than in the feature because
// the right rail reads the activity feed too, and both must share one cache entry.
import { type FeedSearch, feedApi } from "~/lib/app-api/feed";
import { unwrap } from "~/lib/app-api/errors";
import {
  ACTIVITY_PAGE_SIZE,
  CLUBS_PAGE_SIZE,
  EVENTS_PAGE_SIZE,
} from "~/lib/app-api/schemas/feed";
import type { FeedActivity, FeedClub, FeedEvent } from "~/lib/app-api/types/feed";
import { feedKeys } from "./keys";
import type { PagedListConfig } from "./paged-list";

export const eventsFeedList = (where: FeedSearch): PagedListConfig<FeedEvent> => ({
  key: feedKeys.events(where),
  size: EVENTS_PAGE_SIZE,
  id: (event) => event.id,
  fetchPage: async (page, size, signal) => {
    const answer = unwrap(await feedApi.events(page, size, where, signal));
    return { items: answer.items, lastPage: answer.lastPage };
  },
});

export const clubsFeedList = (where: FeedSearch): PagedListConfig<FeedClub> => ({
  key: feedKeys.clubs(where),
  size: CLUBS_PAGE_SIZE,
  id: (club) => club.id,
  fetchPage: async (page, size, signal) => {
    const answer = unwrap(await feedApi.clubs(page, size, where, signal));
    return { items: answer.items, lastPage: answer.lastPage };
  },
});

export const activityFeedList = (): PagedListConfig<FeedActivity> => ({
  key: feedKeys.activity(),
  size: ACTIVITY_PAGE_SIZE,
  id: (activity) => activity.id,
  fetchPage: async (page, size, signal) => {
    const answer = unwrap(await feedApi.activity(page, size, signal));
    return { items: answer.items, lastPage: answer.lastPage };
  },
});

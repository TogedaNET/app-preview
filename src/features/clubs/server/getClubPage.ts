import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import { type TogedaApi, serverApi, serviceApi } from "~/lib/api";
import { TogedaApiError, isAccountBlocked } from "~/lib/api/errors";
import type { Club, ClubTier, MiniUser } from "~/lib/api/types";
import type { EventCardData } from "~/lib/app-api/types/users";
import type { ClubStatusResponse } from "~/lib/app-api/types/clubs";
import { toClubStatus } from "~/features/club-membership/logic/status";
import { toEventCard } from "~/features/profile/logic/cards";

/** A bad or unknown id: the backend answers 404, 400 or a "could not find club" message. */
function isMissingClub(err: unknown): boolean {
  if (!(err instanceof TogedaApiError)) return false;
  if (err.status === 404 || err.status === 400) return true;
  return [err.backendMessage, err.debugMessage].some((m) => m && /could not find club/i.test(m));
}

type ClubRead = { api: TogedaApi; club: Club; userId: string | null };

/**
 * The club as this viewer sees it, once per request: the page, its link preview and the status the
 * page hands the browser all read it here, so a signed-in visitor's own standing costs one call
 * instead of two (ticket 4.1; before it the page read the club twice).
 *
 * A blocked account still gets the page, read as the service account: the browser's own `/api` call
 * then meets the block and `BlockGate` sends them to `/blocked` (ticket 1.6).
 */
export const getClub = cache(async (id: string): Promise<ClubRead> => {
  const { api, user } = await serverApi();
  try {
    return { api, club: await api.clubs.getClubById(id), userId: user?.sub ?? null };
  } catch (err) {
    if (isMissingClub(err)) notFound();
    if (!isAccountBlocked(err)) throw err;
    const service = serviceApi();
    return { api: service, club: await service.clubs.getClubById(id), userId: null };
  }
});

export type ClubPageData = {
  club: Club;
  /** What the browser starts with, for a signed-in viewer. */
  status: ClubStatusResponse | null;
  members: MiniUser[];
  /** The members read's own `listCount` (iOS's header count), or what the club itself says. */
  membersCount: number;
  /** Friends in common who are in it; null when nobody is signed in or the read failed. */
  mutuals: number | null;
  events: EventCardData[];
  eventsCount: number;
  tierList: ClubTier[];
};

/** iOS's page sizes: `ClubViewModel.membersSize` and `clubEventsSize`. */
const MEMBERS_PAGE = { pageNumber: 0, pageSize: 30 } as const;
const EVENTS_PAGE = { pageNumber: 0, pageSize: 15 } as const;
/** Only `listCount` is wanted, so one row is enough (iOS asks for a page of 1). */
const COUNT_ONLY = { pageNumber: 0, pageSize: 1 } as const;

/**
 * Everything the club page draws, in the parallel reads iOS makes on appear
 * (`ClubView.fetchAllData`). Only the club itself is fatal; each of the others leaves its own part
 * of the page empty, as iOS's print-and-carry-on does.
 *
 * The mutual count is read only for a signed-in visitor, as on iOS.
 */
export async function getClubPage(id: string): Promise<ClubPageData> {
  const { api, club, userId } = await getClub(id);

  const [memberPage, mutuals, eventPage, tierList] = await Promise.all([
    api.clubs
      .getClubMembers(id, MEMBERS_PAGE)
      .then((page) => ({ members: page.data.map((entry) => entry.user), count: page.listCount }))
      // The club carries a few preview members of its own; better than an empty strip.
      .catch(() => ({ members: club.previewMembers, count: club.membersCount })),
    userId
      ? api.users
          .getMutualFriendsInClub(id, COUNT_ONLY)
          .then((page) => page.listCount)
          .catch((): number | null => null)
      : null,
    api.clubs
      .getClubPosts(id, EVENTS_PAGE)
      // Cut down on the server: a card needs nine fields, and the rest of a `PostResponseDto`
      // carries other people's events in full (web-rules rule 6).
      .then((page) => ({ events: page.data.map(toEventCard), count: page.listCount }))
      .catch(() => ({ events: [] as EventCardData[], count: 0 })),
    // The club usually carries its tiers; ask for them separately only when it doesn't.
    club.hasTiers
      ? club.tiers
        ? Promise.resolve(club.tiers)
        : api.clubs.getClubTiers(id).catch((): ClubTier[] => [])
      : Promise.resolve<ClubTier[]>([]),
  ]);

  return {
    club,
    status: userId ? toClubStatus(club, userId) : null,
    members: memberPage.members,
    membersCount: memberPage.count,
    mutuals,
    events: eventPage.events,
    eventsCount: eventPage.count,
    tierList,
  };
}


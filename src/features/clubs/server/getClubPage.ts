import "server-only";
import { notFound } from "next/navigation";
import { serviceApi } from "~/lib/api";
import { TogedaApiError } from "~/lib/api/errors";
import type { Club, ClubTier, MiniUser } from "~/lib/api/types";

/** A bad or unknown id: the backend answers 404, 400 or a "could not find club" message. */
function isMissingClub(err: unknown): boolean {
  if (!(err instanceof TogedaApiError)) return false;
  if (err.status === 404 || err.status === 400) return true;
  return [err.backendMessage, err.debugMessage].some((m) => m && /could not find club/i.test(m));
}

/** The club page's data, read as the service account: the club, then its first members and its tiers. */
export async function getClubPage(id: string): Promise<{ club: Club; members: MiniUser[]; tierList: ClubTier[] }> {
  const api = serviceApi();
  let club: Club;
  try {
    club = await api.clubs.getClubById(id);
  } catch (err) {
    if (isMissingClub(err)) notFound();
    throw err;
  }

  // The club usually carries its tiers; ask for them separately only when it doesn't.
  const [members, tierList] = await Promise.all([
    api.clubs
      .getClubMembers(id, { pageNumber: 0, pageSize: 20 })
      .then((page) => page.data.map((entry) => entry.user))
      .catch(() => club.previewMembers),
    club.hasTiers
      ? club.tiers
        ? Promise.resolve(club.tiers)
        : api.clubs.getClubTiers(id).catch((): ClubTier[] => [])
      : Promise.resolve<ClubTier[]>([]),
  ]);

  return { club, members, tierList };
}

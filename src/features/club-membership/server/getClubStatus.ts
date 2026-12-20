import "server-only";
import type { TogedaApi } from "~/lib/api";
import type { ClubStatusResponse } from "~/lib/app-api/types/clubs";
import { toClubStatus } from "../logic/status";

/**
 * The viewer's standing in a club: what `/api/clubs/[clubId]/status` answers. `api` acts as that
 * viewer; `username` is theirs.
 *
 * The club page doesn't come through here: it already reads the club once as the viewer and maps
 * that answer with the same `toClubStatus` (ticket 4.1).
 */
export async function getClubStatus(api: TogedaApi, username: string, clubId: string): Promise<ClubStatusResponse> {
  return toClubStatus(await api.clubs.getClubById(clubId), username);
}

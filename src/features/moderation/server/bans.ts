import "server-only";
import type { TogedaApi } from "~/lib/api";
import type { BanScope } from "~/lib/app-api/moderation";
import { isClubBanManager, isEventBanManager } from "../logic/banned-list";

/**
 * Whether this viewer may see and lift an entity's bans: an event's host or co-host, a club's admin.
 *
 * The backend refuses anyone else as well, but every answer here carries other people's names and
 * photos, so the route checks before it asks (CLAUDE.md § Security, "send only what the viewer may
 * see"). It costs one read of the entity as the viewer — the same shape 3.3's people pages pay — and
 * it is what lets the route and the page answer **404** rather than 403: a stranger learns nothing
 * about who an event or a club has banned.
 */
export async function viewerManagesBans(api: TogedaApi, scope: BanScope, id: string): Promise<boolean> {
  if (scope === "event") {
    const post = await api.posts.getPostById(id);
    return isEventBanManager(post.currentUserRole);
  }
  const club = await api.clubs.getClubById(id);
  return isClubBanManager(club.currentUserRole);
}

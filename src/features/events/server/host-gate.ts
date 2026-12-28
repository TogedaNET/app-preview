import "server-only";
import type { TogedaApi } from "~/lib/api";
import { managesChatPermissions } from "../logic/chat-permissions";

/**
 * Who may act on an event as its host, checked on our side before the backend is asked.
 *
 * The backend is expected to refuse everyone else too, and these routes said so in a comment — but
 * nobody has confirmed it, and confirming it means calling a write endpoint as a non-host, which
 * changes a real event (QA-FINDINGS 21.1). So the gate is here as well: three writes that can
 * delete an event, flip its state or change who may speak in its chat are not worth leaving on an
 * unverified assumption. `viewerManagesBans` (ticket 3.4) is the same shape for the banned lists.
 *
 * This protects our own `/api` only. The backend stays reachable by the iOS app and by anyone
 * holding a token, so it does **not** replace the backend's own check — it stops these routes being
 * the easy path to a hole we cannot see.
 *
 * A refusal is **not found**, not forbidden: a stranger guessing ids learns nothing about which
 * events exist. That is 3.4's reasoning, and it applies the same way here.
 *
 * Each gate costs one read of the event as the viewer. All three actions are rare and deliberate,
 * so the extra round trip is not worth optimising away.
 */

/**
 * Whether this viewer owns the event.
 *
 * Owner **only**, deliberately: iOS gates the host's delete and start/stop pages on `isOwner` alone
 * (`EventJoinRules.swift:199`), and a co-host falls through to the ordinary participant path. A
 * gate stricter than iOS would lock a co-host out of their own event, and one looser would be no
 * gate at all, so this follows the Swift exactly.
 */
export async function viewerOwnsEvent(api: TogedaApi, eventId: string, username: string): Promise<boolean> {
  const post = await api.posts.getPostById(eventId);
  return post.owner.id === username;
}

/**
 * Whether this viewer may change the event chat's permissions: its owner, host or co-host, once the
 * event has ended and it has a chat room. The rule itself is ticket 3.5's port of
 * `EventView.swift:586-592`, shared with the ⋯ menu that offers the row, so the server and the
 * browser cannot disagree about who may do this.
 */
export async function viewerManagesChatPermissions(
  api: TogedaApi,
  eventId: string,
  username: string,
): Promise<boolean> {
  const post = await api.posts.getPostById(eventId);
  return managesChatPermissions({
    status: post.status,
    hasChatRoom: post.chatRoomId != null,
    isOwner: post.owner.id === username,
    role: post.currentUserRole,
  });
}

import { describe, expect, it } from "vitest";
import { viewerManagesChatPermissions, viewerOwnsEvent } from "./host-gate";
import type { TogedaApi } from "~/lib/api";
import type { Post } from "~/lib/api/types";

/**
 * Only the fields the gates read. The rest of `PostResponseDto` is irrelevant here, and spelling it
 * out would hide which four decide the answer.
 */
function post(over: Partial<Post> = {}): Post {
  return {
    id: "EV1",
    owner: { id: "owner-1" },
    status: "HAS_ENDED",
    chatRoomId: "CHAT1",
    currentUserRole: "NORMAL",
    ...over,
  } as unknown as Post;
}

const apiFor = (p: Post): TogedaApi => ({ posts: { getPostById: async () => p } }) as unknown as TogedaApi;

describe("viewerOwnsEvent", () => {
  it("is true for the owner", async () => {
    await expect(viewerOwnsEvent(apiFor(post()), "EV1", "owner-1")).resolves.toBe(true);
  });

  it("is false for a stranger", async () => {
    await expect(viewerOwnsEvent(apiFor(post()), "EV1", "someone-else")).resolves.toBe(false);
  });

  // The one that matters: iOS gates delete and start/stop on `isOwner` alone, so a co-host — who
  // *can* manage the banned list and the chat permissions — still cannot delete or stop the event.
  it("is false for a co-host, as iOS has it", async () => {
    const api = apiFor(post({ currentUserRole: "CO_HOST" }));
    await expect(viewerOwnsEvent(api, "EV1", "co-host-1")).resolves.toBe(false);
  });

  it("is false for a host who is not the owner", async () => {
    const api = apiFor(post({ currentUserRole: "HOST" }));
    await expect(viewerOwnsEvent(api, "EV1", "host-1")).resolves.toBe(false);
  });
});

describe("viewerManagesChatPermissions", () => {
  it("lets the owner of an ended event with a chat room through", async () => {
    await expect(viewerManagesChatPermissions(apiFor(post()), "EV1", "owner-1")).resolves.toBe(true);
  });

  it("lets a host and a co-host through, unlike the owner-only actions", async () => {
    const host = apiFor(post({ currentUserRole: "HOST" }));
    const coHost = apiFor(post({ currentUserRole: "CO_HOST" }));
    await expect(viewerManagesChatPermissions(host, "EV1", "host-1")).resolves.toBe(true);
    await expect(viewerManagesChatPermissions(coHost, "EV1", "co-host-1")).resolves.toBe(true);
  });

  it("refuses an ordinary participant", async () => {
    await expect(viewerManagesChatPermissions(apiFor(post()), "EV1", "nobody")).resolves.toBe(false);
  });

  it("refuses an event that has not ended, even for its owner", async () => {
    const api = apiFor(post({ status: "HAS_STARTED" }));
    await expect(viewerManagesChatPermissions(api, "EV1", "owner-1")).resolves.toBe(false);
  });

  // The spec types `chatRoomId` as `string | undefined`, so "no chat room" is the field being
  // absent. The gate reads it with `!= null`, which covers an explicit null too — the backend has
  // sent one where the spec said optional before (QA-FINDINGS, the `maximumPeople` "3/null" bug).
  it("refuses an ended event with no chat room, since there is nothing to permit", async () => {
    const api = apiFor(post({ chatRoomId: undefined }));
    await expect(viewerManagesChatPermissions(api, "EV1", "owner-1")).resolves.toBe(false);
  });
});

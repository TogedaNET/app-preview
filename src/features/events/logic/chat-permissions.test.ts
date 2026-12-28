import { describe, expect, it } from "vitest";
import {
  type ChatPermissionChoices,
  changedFields,
  chatPermissionsOf,
  hasChanges,
  managesChatPermissions,
} from "./chat-permissions";

// iOS has no unit tests for the chat permissions, so these cases come from the spec's rules 6-10
// (ios-port/event-host-actions/SPEC.md).

const choices = (write: ChatPermissionChoices["write"], share: ChatPermissionChoices["share"]): ChatPermissionChoices => ({
  write,
  share,
});

describe("chatPermissionsOf (R8)", () => {
  it("reads a restricted chat as hosts only", () => {
    expect(chatPermissionsOf({ chatRoomIsRestricted: true, chatSharePermission: "ADMINS_ONLY" })).toEqual(
      choices("hostsOnly", "ADMINS_ONLY"),
    );
  });

  it("reads an unrestricted chat as everyone", () => {
    expect(chatPermissionsOf({ chatRoomIsRestricted: false, chatSharePermission: "REQUIRES_APPROVAL" })).toEqual(
      choices("all", "REQUIRES_APPROVAL"),
    );
  });

  it("treats a missing restriction flag as everyone", () => {
    expect(chatPermissionsOf({}).write).toBe("all");
  });

  it("treats a missing share permission as ALL", () => {
    expect(chatPermissionsOf({ chatRoomIsRestricted: true }).share).toBe("ALL");
  });

  it("treats a share permission it doesn't know as ALL", () => {
    expect(chatPermissionsOf({ chatSharePermission: "SOMETHING_NEW" }).share).toBe("ALL");
  });
});

describe("changedFields (R9)", () => {
  const baseline = choices("all", "ALL");

  it("sends nothing when nothing changed", () => {
    expect(changedFields(baseline, baseline)).toEqual({});
  });

  it("sends only the write access when only it changed", () => {
    expect(changedFields(choices("hostsOnly", "ALL"), baseline)).toEqual({ isRestricted: true });
  });

  it("sends only the share permission when only it changed", () => {
    expect(changedFields(choices("all", "ADMINS_ONLY"), baseline)).toEqual({ chatSharePermission: "ADMINS_ONLY" });
  });

  it("sends both when both changed", () => {
    expect(changedFields(choices("hostsOnly", "REQUIRES_APPROVAL"), baseline)).toEqual({
      isRestricted: true,
      chatSharePermission: "REQUIRES_APPROVAL",
    });
  });

  it("sends false when the write access goes back to everyone", () => {
    expect(changedFields(choices("all", "ALL"), choices("hostsOnly", "ALL"))).toEqual({ isRestricted: false });
  });
});

describe("hasChanges (R10)", () => {
  it("is false for the same choices", () => {
    expect(hasChanges(choices("all", "ALL"), choices("all", "ALL"))).toBe(false);
  });

  it("is true when either choice moved", () => {
    expect(hasChanges(choices("hostsOnly", "ALL"), choices("all", "ALL"))).toBe(true);
    expect(hasChanges(choices("all", "ADMINS_ONLY"), choices("all", "ALL"))).toBe(true);
  });
});

describe("managesChatPermissions (R6)", () => {
  const ended = { status: "HAS_ENDED" as const, hasChatRoom: true };

  it("lets the owner in", () => {
    expect(managesChatPermissions({ ...ended, isOwner: true, role: "NORMAL" })).toBe(true);
  });

  it("lets the host and a co-host in", () => {
    expect(managesChatPermissions({ ...ended, isOwner: false, role: "HOST" })).toBe(true);
    expect(managesChatPermissions({ ...ended, isOwner: false, role: "CO_HOST" })).toBe(true);
  });

  it("keeps a participant and a stranger out", () => {
    expect(managesChatPermissions({ ...ended, isOwner: false, role: "NORMAL" })).toBe(false);
    expect(managesChatPermissions({ ...ended, isOwner: false, role: null })).toBe(false);
  });

  it("keeps everyone out while the event hasn't ended", () => {
    expect(managesChatPermissions({ ...ended, status: "NOT_STARTED", isOwner: true, role: "HOST" })).toBe(false);
    expect(managesChatPermissions({ ...ended, status: "HAS_STARTED", isOwner: true, role: "HOST" })).toBe(false);
  });

  it("keeps everyone out when the event has no chat room", () => {
    expect(managesChatPermissions({ ...ended, hasChatRoom: false, isOwner: true, role: "HOST" })).toBe(false);
  });
});

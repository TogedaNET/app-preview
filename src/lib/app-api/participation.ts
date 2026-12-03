// Joining, leaving and cancelling a request, for events and clubs alike. One function per route; safe for client components.
import { call, postJson } from "./core";
import type { SuccessResponse } from "./types/common";
import type { CancelJoinRequest, JoinRequest, LeaveRequest } from "./types/participation";

export const participationApi = {
  /** 409 (already joined or requested) counts as success. */
  join: (body: JoinRequest) =>
    call<SuccessResponse>("/api/join", postJson(body), [409]),

  leave: (body: LeaveRequest) =>
    call<SuccessResponse>("/api/leave", postJson(body)),

  cancelJoin: (body: CancelJoinRequest) =>
    call<SuccessResponse>("/api/cancel-join", postJson(body)),
};

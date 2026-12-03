// Joining, leaving and cancelling a request, for events and clubs alike. One function per route; safe for client components.
import { call, postJson } from "./core";
import type { SuccessResponse } from "./types/common";
import type { CancelJoinRequest, JoinRequest, LeaveRequest } from "./types/participation";

export const participationApi = {
  /** 409 (already joined or requested) counts as success. */
  join: (token: string, body: JoinRequest) =>
    call<SuccessResponse>("/api/join", postJson(body, token), [409]),

  leave: (token: string, body: LeaveRequest) =>
    call<SuccessResponse>("/api/leave", postJson(body, token)),

  cancelJoin: (token: string, body: CancelJoinRequest) =>
    call<SuccessResponse>("/api/cancel-join", postJson(body, token)),
};

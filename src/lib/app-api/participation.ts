// Joining, leaving and cancelling a request, for events and clubs alike. One function per route; safe for client components.
import { call, q } from "./core";
import type { SuccessResponse } from "./types/common";
import type { CancelJoinRequest, JoinRequest, LeaveRequest, ParticipationTarget } from "./types/participation";

const base = ({ type, id }: ParticipationTarget) => `/api/${type === "event" ? "events" : "clubs"}/${q(id)}`;
const post: RequestInit = { method: "POST" };

export const participationApi = {
  /** Already joined or requested counts as success. */
  join: (target: JoinRequest) => call<SuccessResponse>(`${base(target)}/join`, post),

  leave: (target: LeaveRequest) => call<SuccessResponse>(`${base(target)}/leave`, post),

  cancelJoin: ({ type = "event", id }: CancelJoinRequest) =>
    call<SuccessResponse>(`${base({ type, id })}/cancel-join`, post),
};

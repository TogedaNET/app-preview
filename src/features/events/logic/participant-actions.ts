// Which actions one participant row offers (SPEC rules 10-16, `UsersListView.swift:592-693`).
// iOS splits them between a ⋯ menu and two swipe actions; the web has one menu per row, so this is
// the single place that decides. Pure, so the whole matrix is testable.
import type { LocationStatus, ParticipantRow } from "~/lib/app-api/types/events";
import type { RowViewer } from "./participant-row";
import { isEventStaff } from "./participant-row";

export type ParticipantAction =
  | "makeCoHost"
  | "removeCoHost"
  | "markArrived"
  | "markNotShown"
  | "resetStatus"
  | "refund"
  | "report"
  | "remove";

/** The event facts that decide what a row offers. */
export type ActionContext = {
  viewer: RowViewer;
  /** `post.currentUserStatus === "PARTICIPATING"`. */
  isParticipating: boolean;
  hasEnded: boolean;
  /** `post.payment > 0`. */
  paid: boolean;
};

/** The arrival an action sets, for the three that change one. */
export const ARRIVAL_OF: Partial<Record<ParticipantAction, LocationStatus>> = {
  markArrived: "ARRIVED",
  markNotShown: "NOT_SHOWN",
  resetStatus: "NONE",
};

/**
 * The actions this viewer may take on this row, in iOS's order.
 *
 * Empty for the viewer's own row, for anyone who is not participating, and — after the event has
 * ended — for everyone except a host or co-host looking at a marked participant, who may only
 * reset them. iOS's swipe actions still mark people Arrived and Not Shown after the end
 * (`UsersListView.swift:706-729` has no status guard), but the web has one control per row and the
 * menu is the one that survives; the ROADMAP states the rule as "Reset is allowed after the end".
 */
export function participantActions(row: ParticipantRow, context: ActionContext): ParticipantAction[] {
  const { viewer, isParticipating, hasEnded, paid } = context;
  if (viewer.id === row.id || !isParticipating) return [];

  if (hasEnded) {
    const canReset = isEventStaff(viewer) && row.type === "NORMAL" && row.locationStatus !== "NONE";
    return canReset ? ["resetStatus"] : [];
  }

  const actions: ParticipantAction[] = [];
  const isHost = viewer.role === "HOST";
  const staff = isEventStaff(viewer);

  // iOS asks `user.type == .NORMAL` for Make a Co-Host and "anything else" for Remove as a Co-Host,
  // which can only ever be a CO_HOST row: the single HOST row belongs to the owner, and the owner is
  // the viewer whenever the viewer's role is HOST, so their own row has already been excluded above.
  // Spelling it out this way cannot offer to demote the host.
  if (isHost && row.type === "NORMAL") actions.push("makeCoHost");
  else if (isHost && row.type === "CO_HOST") actions.push("removeCoHost");

  if (staff && row.type === "NORMAL") {
    if (row.locationStatus !== "ARRIVED") actions.push("markArrived");
    if (row.locationStatus !== "NOT_SHOWN") actions.push("markNotShown");
    if (row.locationStatus !== "NONE") actions.push("resetStatus");
  }

  if (isHost && row.type !== "HOST" && paid) actions.push("refund");

  actions.push("report");

  // Free events remove, paid events refund: the two are never offered together.
  if (!paid && staff && row.type !== "HOST") actions.push("remove");

  return actions;
}

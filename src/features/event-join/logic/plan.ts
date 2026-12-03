// Where the event sheet opens and which steps it plans. Pure: safe in the browser and tests.
import { gateClubFromMembership } from "~/features/club-membership/logic/gate";
import type { Prepared } from "../hooks/prepare";
import { type JoinPage, type JoinStep, blockedReason, hasTierGate, joinSteps, sheetEntry } from "./rules";

/** The page the sheet opens on and the steps it plans (iOS EventSheetEntry + planJoin). */
export function planFrom(p: Prepared, initialPage: JoinPage | null): { stack: JoinPage[]; journey: JoinStep[] } {
  if (p.blocked) return { stack: [{ kind: "blocked" }], journey: [] };
  if (initialPage) return { stack: [initialPage], journey: [] };
  const now = new Date();
  const clubBanned = p.membership?.club.bannedForCurrentUser ?? p.event.clubBannedForCurrentUser;
  const entry = sheetEntry(p.event, p.event.isOwner, clubBanned, now);
  if (entry) return { stack: [entry], journey: [] };
  // Without the club its membership can't be checked; an event that can't be joined anyway still explains why.
  if (hasTierGate(p.event) && !p.membership && !blockedReason(p.event, now)) {
    return { stack: [{ kind: "clubUnavailable" }], journey: [] };
  }
  const gate = p.membership ? gateClubFromMembership(p.membership) : null;
  const journey = joinSteps(p.event, gate, p.tickets?.length ?? null, now);
  return { stack: [{ kind: journey[0] ?? "details" }], journey };
}

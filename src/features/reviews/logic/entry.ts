// Who may review an event, and which step opens first (iOS `ParticipantsEventReview.swift:20-35`).
// Pure: the page decides with it on the server, the route re-checks with it, and the tests pin it.

export type ReviewerRole = "HOST" | "CO_HOST" | "NORMAL";

export type ReviewSubject = {
  role: ReviewerRole;
  status: "NOT_STARTED" | "HAS_STARTED" | "HAS_ENDED";
  /** `currentUserStatus === "PARTICIPATING"`. */
  participating: boolean;
  participantsCount: number;
};

export type ReviewAccess =
  /** A guest or co-host: the stars first, then the people. */
  | "stars"
  /** A host with somebody to rate: straight to the people. */
  | "participants"
  /** A host whose event had nobody but them (SPEC rule 6, decision D2). */
  | "nobody"
  /** They were not at this event, so there is nothing for them to review. */
  | "notYours"
  /** The event has not ended, so there is nothing to review yet. */
  | "notEnded";

/**
 * iOS never asks any of this: the only way in is a notification row the backend sends to exactly
 * the right people. A web route is an address anyone can type, so the page asks (SPEC decision D1).
 *
 * Participation is checked before the event's state, because it is the permanent condition: a
 * stranger is never going to be able to review this event, while "it hasn't ended yet" is a
 * temporary no and would be a misleading thing to tell them.
 *
 * The host's branch is iOS's, `participantsCount > 1`
 * (`ParticipantsEventReview.swift:29`) — at one, the only participant is the host.
 *
 * **A co-host rates the event like a guest.** iOS's test is `!= .HOST` (`:27`, and again at
 * `RateParticipantsView.swift:118`), so `.CO_HOST` takes the star step and sends `ratePost`.
 */
export function reviewAccess({
  role,
  status,
  participating,
  participantsCount,
}: ReviewSubject): ReviewAccess {
  const refusal = reviewRefusal({ role, status, participating });
  if (refusal) return refusal;
  if (role === "HOST") return participantsCount > 1 ? "participants" : "nobody";
  return "stars";
}

/**
 * The half of the gate a route can check without knowing how many people came: were they there, and
 * has the event ended. A host with nobody to rate still posts a Finish — no stars and no likes — to
 * clear the prompt (SPEC decision D2), so the count is the screen's business and not the route's.
 */
export function reviewRefusal({
  role,
  status,
  participating,
}: Omit<ReviewSubject, "participantsCount">): "notYours" | "notEnded" | null {
  const wasThere = role === "HOST" || role === "CO_HOST" || participating;
  if (!wasThere) return "notYours";
  if (status !== "HAS_ENDED") return "notEnded";
  return null;
}

/** Whether this person sends `ratePost` at all (SPEC rule 11, step 2). */
export const ratesTheEvent = (role: ReviewerRole): boolean => role !== "HOST";

/** Whether the review flow may be offered at all — the event page's entry (SPEC adaptation A6). */
export const canReview = (subject: ReviewSubject): boolean => {
  const access = reviewAccess(subject);
  return access === "stars" || access === "participants" || access === "nobody";
};

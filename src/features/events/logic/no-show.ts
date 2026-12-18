// Apply No-Show (SPEC rules 24-27, `UsersListView.swift:107-161, 391-407`).
// The host's one-shot sweep after the event ends; pure so the gate and its two explanations are
// decided in one place.

export type NoShowState = {
  /** Only the host sees the button at all. */
  visible: boolean;
  /** It only works once the event has ended and before the no-shows have been applied. */
  enabled: boolean;
  /** What a tap says while it is disabled; null when it is enabled. */
  hint: string | null;
};

export function noShowState({
  isHost,
  hasEnded,
  applied,
}: {
  isHost: boolean;
  hasEnded: boolean;
  /** `PostParticipantsListResponseDto.noShowsApplied`; true until a page proves otherwise. */
  applied: boolean;
}): NoShowState {
  if (!isHost) return { visible: false, enabled: false, hint: null };
  if (!hasEnded) return { visible: true, enabled: false, hint: "Available once the event ends" };
  if (applied) return { visible: true, enabled: false, hint: "The no-shows were already applied" };
  return { visible: true, enabled: true, hint: null };
}

export const NO_SHOW_DIALOG = {
  title: "All set with the list?",
  message:
    "Quick check before you apply — give the participants one more look to make sure everyone's marked correctly.",
  confirm: "Apply",
  cancel: "Not yet",
} as const;

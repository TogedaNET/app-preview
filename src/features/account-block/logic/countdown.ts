// The blocked page's rules, ported from iOS `Components/Sheets/BlockedDeviceView.swift`.
// Pure TypeScript: no React, no server imports, so every number here is tested.

/**
 * Both cooldowns, in seconds. iOS has one constant for the two
 * (`BlockedDeviceView.swift:23`: `refreshCooldown = 5 * 60`), used for the refresh button and for
 * the gap between appeals.
 */
export const COOLDOWN_SECONDS = 5 * 60;

/** iOS truncates at this length as the person types (`:147-149`); the schema's maxLength matches. */
export const APPEAL_MAX_LENGTH = 4000;

/** Longer than this and the reason collapses behind "Show more" (`:300`). */
export const REASON_TOGGLE_THRESHOLD = 320;

/** The collapsed reason's height (`:299`). */
export const REASON_CLAMP_LINES = 6;

/** The status that means the block has been lifted: the only way off the page (`:264`). */
export const ACTIVE_STATUS = "active";

/** iOS's `String(format: "%d:%02d", …)` (`:212`). Never negative. */
export function countdownText(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** "Refresh status", or the countdown while the cooldown runs (`:196`). */
export function refreshButtonLabel(seconds: number): string {
  return seconds > 0 ? `Refresh in ${countdownText(seconds)}` : "Refresh status";
}

/** "Send appeal" the first time, "Send again" after one is on the case, else the countdown (`:215-220`). */
export function appealButtonLabel({ seconds, sent }: { seconds: number; sent: boolean }): string {
  if (seconds > 0) return `Send again in ${countdownText(seconds)}`;
  return sent ? "Send again" : "Send appeal";
}

/** Sending needs text and no cooldown (`:182-184`; iOS trims whitespace and newlines the same way). */
export function canSendAppeal({ text, seconds }: { text: string; seconds: number }): boolean {
  return seconds <= 0 && text.trim().length > 0;
}

/** The cap, applied as the person types rather than on submit (`:147-149`). */
export function capAppealText(text: string): string {
  return text.length > APPEAL_MAX_LENGTH ? text.slice(0, APPEAL_MAX_LENGTH) : text;
}

/** Whether the reason is long enough to earn a "Show more" toggle (`:300`). */
export function reasonNeedsToggle(reason: string): boolean {
  return reason.length > REASON_TOGGLE_THRESHOLD;
}

/** Only a non-empty reason gets a row (`:126`). */
export function hasReason(reason: string | undefined): reason is string {
  return reason !== undefined && reason.trim() !== "";
}

/** The block has been lifted, so the person leaves the page (`:264`). */
export function isCaseActive(status: string | undefined): boolean {
  return status === ACTIVE_STATUS;
}

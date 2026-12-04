// When the server-error screen tries again (iOS InternalServerErrorView). Pure: tested on its own.

export const FIRST_RETRY_MS = 5_000;
export const RETRY_MS = 10_000;
/** An error screen on the same page this soon after a try is that try failing, not a new outage. */
const SAME_OUTAGE_MS = 60_000;

export type LastRetry = { at: number; manual: boolean; page: string };

/**
 * The wait before the next automatic try, counted from the end of the last one: 5 s for a new
 * outage and after Try Again Now, 10 s after an automatic try (iOS: 5 s once, then 10 s; a manual
 * try starts the delay over).
 */
export function nextRetryDelay(now: number, page: string, last: LastRetry | null): number {
  if (last?.page !== page || now - last.at > SAME_OUTAGE_MS) return FIRST_RETRY_MS;
  return last.manual ? FIRST_RETRY_MS : RETRY_MS;
}

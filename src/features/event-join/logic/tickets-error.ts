// What the ticket list says when it couldn't load (R13, R44). Pure: safe in tests.
import { AppApiError } from "~/lib/app-api/errors";

export const TICKETS_CONNECTION_MESSAGE = "Check your connection and try again.";

/** 400, 403 and 404 explain themselves; anything else, or no answer, is the connection. */
export function ticketsErrorMessage(error: unknown): string {
  if (error instanceof AppApiError && (error.status === 400 || error.status === 403 || error.status === 404)) {
    return error.data.error ?? TICKETS_CONNECTION_MESSAGE;
  }
  return TICKETS_CONNECTION_MESSAGE;
}

// What the person reads while a place search runs, word for word from iOS's LocationSearchSheet and
// LocationSearchViewModel. Pure, so every state is a unit test instead of a screenshot.
import type { PlaceSearchMode } from "~/lib/app-api/types/places";

/** The codes the /api/places routes send, which the field branches on (never on message text). */
export const PLACE_ERROR_CODES = {
  /** cities mode, and the picked place is an address or has no city at all. */
  notACity: "NOT_A_CITY",
  /** Google has no such place any more. */
  notFound: "NOT_FOUND",
  /** No server key, so no lookup can be made. */
  unavailable: "PLACES_UNAVAILABLE",
} as const;

/** What the field is doing, as far as the person can tell. */
export type SearchPhase = "idle" | "searching" | "results" | "noMatch" | "failed";

/** A line and its explanation, shown in place of the list. */
export type StatusMessage = { title: string; detail?: string };

/** iOS puts the query in curly quotes (LocationSearchSheet.swift:320). */
const quoted = (query: string) => `“${query}”`;

/**
 * The message for a phase, or null when the list itself is the answer. `query` is the text the
 * no-match line echoes.
 */
export function searchMessage(
  phase: SearchPhase,
  { mode, query }: { mode: PlaceSearchMode; query: string },
): StatusMessage | null {
  switch (phase) {
    case "searching":
      return { title: "Searching…" };
    case "noMatch":
      return {
        title: `${mode === "cities" ? "No cities match" : "No places match"} ${quoted(query)}`,
        detail: "Check the spelling or try a nearby town.",
      };
    case "failed":
      return { title: "Couldn't search right now", detail: "Check your connection and try again." };
    case "idle":
    case "results":
      return null;
  }
}

/**
 * What a refused pick says above the list. A place that isn't a city gets iOS's own words
 * (LocationSearchViewModel.swift:94); everything else gets its failure message (:89).
 */
export function pickErrorMessage(code: string | undefined): string {
  return code === PLACE_ERROR_CODES.notACity
    ? "Choose a city or town."
    : "Couldn't open that place. Please try again.";
}

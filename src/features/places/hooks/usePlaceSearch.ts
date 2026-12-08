"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { placesApi } from "~/lib/app-api/places";
import type { PlaceSearchMode, PlaceSuggestion, ResolvedPlace } from "~/lib/app-api/types/places";
import type { Point } from "../logic/place";
import { rememberAnswer, searchCacheKey } from "../logic/search-cache";
import { pickErrorMessage, type SearchPhase } from "../logic/search-status";

/** iOS's completer streams as you type; a billed request waits for a pause instead (web-rules §races). */
const DEBOUNCE_MS = 300;

type Args = {
  mode: PlaceSearchMode;
  /**
   * The text the field opens with: the name of a place the caller already has. It is treated as a
   * settled answer, so opening the field does not spend a search on it (onboarding step 4, coming
   * back to a city that was already picked).
   */
  initialQuery?: string;
  /** Where to rank results around, when the caller has a centre. Only ranks; nothing is excluded. */
  bias?: Point;
  onPick: (place: ResolvedPlace) => void;
};

/** A field's search: its text, its rows, the pick being resolved, and what each state says. */
export type PlaceSearch = {
  query: string;
  /** The person typed. Abandons the search and the pick in flight (iOS clears its flags the same way). */
  type: (text: string) => void;
  /** Back to empty, with everything in flight abandoned. */
  clear: () => void;
  phase: SearchPhase;
  suggestions: PlaceSuggestion[];
  /** The row waiting for its place; every row is disabled while one is. */
  resolvingId: string | null;
  /** Why the last pick didn't open, in iOS's words. */
  pickError: string | null;
  pick: (suggestion: PlaceSuggestion) => void;
};

/** A Google session groups a query's keystrokes and its pick into one billed session. */
function newSessionToken(): string | undefined {
  return typeof crypto?.randomUUID === "function" ? crypto.randomUUID() : undefined;
}

export function usePlaceSearch({ mode, bias, initialQuery, onPick }: Args): PlaceSearch {
  const [query, setQuery] = useState(initialQuery ?? "");
  const [phase, setPhase] = useState<SearchPhase>("idle");
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [pickError, setPickError] = useState<string | null>(null);

  /** One number per search: an answer from an older one is dropped (useTicketCheckout's pattern). */
  const generation = useRef(0);
  const picking = useRef<AbortController | null>(null);
  const answers = useRef(new Map<string, PlaceSuggestion[]>());
  const sessionToken = useRef<string | undefined>(undefined);
  /** The text we filled in ourselves after a pick: it is the answer, not a new question. */
  const settled = useRef<string | null>(initialQuery ?? null);

  // The values the async calls read, so neither one re-runs the search.
  const biasKey = bias ? `${bias.latitude},${bias.longitude}` : "";
  const latest = useRef({ bias, onPick });
  latest.current = { bias, onPick };

  useEffect(() => {
    const text = query.trim();
    // A new question abandons the old answer, the old failure and the pick being resolved.
    generation.current += 1;
    const mine = generation.current;
    picking.current?.abort();
    picking.current = null;
    setResolvingId(null);
    setPickError(null);

    if (settled.current === query) return;
    settled.current = null;

    if (!text) {
      setPhase("idle");
      setSuggestions([]);
      return;
    }

    const key = searchCacheKey(mode, latest.current.bias, text);
    const remembered = answers.current.get(key);
    if (remembered) {
      setSuggestions(remembered);
      setPhase(remembered.length > 0 ? "results" : "noMatch");
      return;
    }

    setPhase("searching");
    let alive = true;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const res = await placesApi.suggest(
            { query: text, mode, bias: latest.current.bias, sessionToken: sessionToken.current ??= newSessionToken() },
            controller.signal,
          );
          if (!alive || mine !== generation.current) return;
          if (!res.ok) {
            setSuggestions([]);
            setPhase("failed");
            return;
          }
          const rows = res.data.suggestions;
          rememberAnswer(answers.current, key, rows);
          setSuggestions(rows);
          setPhase(rows.length > 0 ? "results" : "noMatch");
        } catch {
          // An abort lands here too, which the generation check has already ruled out.
          if (!alive || mine !== generation.current) return;
          setSuggestions([]);
          setPhase("failed");
        }
      })();
    }, DEBOUNCE_MS);

    return () => {
      alive = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, mode, biasKey]);

  const pick = useCallback(
    (suggestion: PlaceSuggestion) => {
      // One pick at a time: iOS disables every row while one resolves.
      if (picking.current) return;
      const mine = generation.current;
      const controller = new AbortController();
      picking.current = controller;
      setResolvingId(suggestion.id);
      setPickError(null);
      void (async () => {
        try {
          const res = await placesApi.resolve(
            { id: suggestion.id, mode, sessionToken: sessionToken.current },
            controller.signal,
          );
          if (mine !== generation.current) return;
          if (!res.ok) {
            setPickError(pickErrorMessage(res.data.code));
            return;
          }
          // The pick ends the Google session it was part of.
          sessionToken.current = undefined;
          // The place's own name: "City, Country" in cities mode, the venue's name in places mode.
          const title = res.data.place.name;
          settled.current = title;
          setQuery(title);
          setSuggestions([]);
          setPhase("idle");
          latest.current.onPick(res.data.place);
        } catch {
          if (mine === generation.current) setPickError(pickErrorMessage(undefined));
        } finally {
          if (picking.current === controller) picking.current = null;
          if (mine === generation.current) setResolvingId(null);
        }
      })();
    },
    [mode],
  );

  // The field can be unmounted mid-pick (a sheet closing): drop the request with it.
  useEffect(() => () => picking.current?.abort(), []);

  const clear = useCallback(() => {
    settled.current = null;
    setQuery("");
  }, []);

  return { query, type: setQuery, clear, phase, suggestions, resolvingId, pickError, pick };
}

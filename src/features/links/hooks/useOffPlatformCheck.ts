"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { MAX_CHECKED_LINKS } from "~/lib/app-api/schemas/links";
import { offPlatformCheckQuery } from "~/lib/query/links";
import type { OffPlatformLookup } from "../logic/editor";
import { type OffPlatformMatch, linkCandidates, textSpans, uniqueByDomain } from "../logic/off-platform";

/** The repo's debounce for anything typed (`web-rules.md` § Races). */
const SETTLE_MS = 300;

/** Neither scan can produce a candidate holding whitespace, so one joined string is the set. */
const SEPARATOR = "\n";

export type OffPlatformCheck = {
  /** The verdict for one written link. `null` until the check has answered for it. */
  lookup: OffPlatformLookup;
  /** The flagged links the note names: each domain once, in text order. */
  matches: OffPlatformMatch[];
  /** The check could not run, so the note cannot be trusted and says so instead. */
  failed: boolean;
  retry: () => void;
};

/**
 * Which of the links in `text` lead off Togeda, for the author who is writing it.
 *
 * iOS answers this on the device, from the list it keeps there (`OffPlatformLinkStore`). The web
 * keeps the list on the server, so this asks `/api/links/off-platform` instead — and sends only the
 * links, never the text around them. Finding the links needs no list at all.
 *
 * It asks **when the set of links changes**, not when the text does: typing prose between two links
 * asks nothing, and each answer is cached under its own set, so deleting a link and typing it back
 * is free. The question waits `SETTLE_MS` after the set last changed, so a URL typed a character at
 * a time asks once.
 */
export function useOffPlatformCheck(text: string): OffPlatformCheck {
  // Everything that might be a link, by both scans: the note's (iOS `offPlatformLinks(in:)`) and the
  // rows' (iOS `attributedDescription`). The two differ on malformed markdown, as iOS's own two do,
  // so the question covers the union and each view then reads back what it needs.
  const asked = useMemo(() => {
    const seen = new Set<string>();
    for (const candidate of linkCandidates(text)) seen.add(candidate.raw);
    for (const span of textSpans(text)) seen.add(span.target);
    return [...seen].slice(0, MAX_CHECKED_LINKS).join(SEPARATOR);
  }, [text]);

  const [settledKey, setSettledKey] = useState(asked);
  useEffect(() => {
    const timer = setTimeout(() => setSettledKey(asked), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [asked]);

  const settled = useMemo(() => (settledKey === "" ? [] : settledKey.split(SEPARATOR)), [settledKey]);
  const query = useQuery(offPlatformCheckQuery(settled));

  // Every verdict so far, so the note does not blink away while the next link is being typed.
  const [known, setKnown] = useState<ReadonlyMap<string, OffPlatformMatch | null>>(new Map());
  const answer = query.data;
  useEffect(() => {
    if (!answer) return;
    setKnown((previous) => {
      const next = new Map(previous);
      settled.forEach((raw, index) => next.set(raw, answer[index] ?? null));
      return next;
    });
  }, [answer, settled]);

  const lookup: OffPlatformLookup = (target) => known.get(target) ?? null;

  return {
    lookup,
    matches: uniqueByDomain(linkCandidates(text).map((candidate) => lookup(candidate.raw))),
    // A set with nothing in it cannot fail: the query is not even enabled.
    failed: query.isError && settled.length > 0,
    retry: () => void query.refetch(),
  };
}

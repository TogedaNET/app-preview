"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { withoutParams } from "~/lib/links/urls";

/** The marker in the address, and the only thing it can ever mean: "open the join sheet". */
const PARAM = "join";

/**
 * Remembers across a navigation that someone asked to open an event's or club's join sheet.
 *
 * A join sheet that was waiting on a sign-in normally resumes from memory, because `AuthDialog`
 * signs people in over the page. A brand-new account is different: it is sent to `/onboarding`
 * (ticket 1.5), and eight steps later this page is mounted afresh with nothing left in memory. So
 * the request is written into the address, where it survives the round trip, and `returnTo` brings
 * it back.
 *
 * It carries **only** "open the sheet", never an action that completes anything: the person still
 * confirms on the sheet, exactly as they would have before signing in. The club's one-tap free join
 * is therefore not remembered this way — after onboarding they press Join again.
 *
 * Nothing but the marker goes in the URL, and anyone may put it there: opening a sheet is the same
 * as pressing the page's own button.
 */
export function usePendingJoin(): {
  /** The page was opened with the marker, so the sheet was asked for before. */
  wanted: boolean;
  /** Writes the marker, without navigating: the sign-in panel is about to open. */
  remember: () => void;
  /** The request has been answered (or abandoned): the marker goes. */
  forget: () => void;
} {
  // Read in an effect, not during render: the server has no address bar.
  const [wanted, setWanted] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has(PARAM)) setWanted(true);
  }, []);

  const remember = useCallback(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.has(PARAM)) return;
    url.searchParams.set(PARAM, "1");
    // replaceState, not the router: this is the same page, and a push would make Back a dead step.
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }, []);

  const forget = useCallback(() => {
    setWanted(false);
    const here = window.location.pathname + window.location.search + window.location.hash;
    const clean = withoutParams(here, [PARAM]);
    if (clean !== here) window.history.replaceState(null, "", clean);
  }, []);

  // One object for as long as nothing changes, so a consumer's effect can depend on it.
  return useMemo(() => ({ wanted, remember, forget }), [wanted, remember, forget]);
}

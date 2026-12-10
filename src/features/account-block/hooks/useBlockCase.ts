"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { blockedApi } from "~/lib/app-api/blocked";
import type { BlockCaseResponse } from "~/lib/app-api/types/blocked";
import { readFresh } from "~/lib/query/client";
import { blockCaseQuery } from "~/lib/query/blocked";
import { APPEAL_MAX_LENGTH, COOLDOWN_SECONDS, capAppealText, isCaseActive } from "../logic/countdown";

export type BlockCaseState = {
  blockCase: BlockCaseResponse | null;
  /** The first read hasn't landed yet: the reason and end-date rows show skeletons. */
  loading: boolean;
  /** iOS's `fetchFailed` (`BlockedDeviceView.swift:18`). Never lets the person off the page. */
  fetchFailed: boolean;
  secondsUntilRefresh: number;
  refresh: () => void;
  appealText: string;
  setAppealText: (text: string) => void;
  secondsUntilAppeal: number;
  appealSentAt: Date | null;
  appealError: string | null;
  sending: boolean;
  sendAppeal: () => void;
};

/**
 * The blocked page's state, ported from `BlockedDeviceView.swift`.
 *
 * The reads happen at iOS's three moments and no others: on mount, when the tab comes back
 * (iOS's `scenePhase == .active`), and on Refresh status. Only the button starts a cooldown —
 * iOS's `onAppear` and foreground reads deliberately don't (`:71-77` against `:191`), so coming
 * back to the page always re-checks.
 */
export function useBlockCase(): BlockCaseState {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [blockCase, setBlockCase] = useState<BlockCaseResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchFailed, setFetchFailed] = useState(false);
  const [secondsUntilRefresh, setSecondsUntilRefresh] = useState(0);

  const [appealText, setText] = useState("");
  const [secondsUntilAppeal, setSecondsUntilAppeal] = useState(0);
  const [appealSentAt, setAppealSentAt] = useState<Date | null>(null);
  const [appealError, setAppealError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const mounted = useRef(true);
  const left = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  /** One read. The case going `active` is the only way off the page (iOS `:262-266`). */
  const read = useCallback(async () => {
    try {
      const fresh = await readFresh(queryClient, blockCaseQuery());
      if (!mounted.current) return;
      setBlockCase(fresh);
      setFetchFailed(false);
      if (isCaseActive(fresh.status) && !left.current) {
        left.current = true;
        // The route has already cleared the cookie on its own answer, so the page would redirect
        // on its next render anyway; this just doesn't make them wait for it.
        router.replace("/");
      }
    } catch {
      // Offline, 404, 429, 502 — all the same to the person, and none of them lets them out
      // (iOS `ContentViewModel.swift:118-122`: anything but "active" keeps the block).
      if (mounted.current) setFetchFailed(true);
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, [queryClient, router]);

  // On mount, and whenever the tab comes back: the web's "the app became active".
  useEffect(() => {
    void read();
    function onVisible() {
      if (document.visibilityState === "visible") void read();
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [read]);

  // One ticker for both countdowns, as iOS has (`:28`, `:78-81`).
  useEffect(() => {
    if (secondsUntilRefresh <= 0 && secondsUntilAppeal <= 0) return;
    const timer = setInterval(() => {
      setSecondsUntilRefresh((s) => (s > 0 ? s - 1 : 0));
      setSecondsUntilAppeal((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsUntilRefresh, secondsUntilAppeal]);

  /** iOS sets the cooldown *before* the read, so a failed refresh still costs the wait (`:191-193`). */
  const refresh = useCallback(() => {
    setSecondsUntilRefresh(COOLDOWN_SECONDS);
    void read();
  }, [read]);

  const setAppealText = useCallback((text: string) => setText(capAppealText(text)), []);

  const sendAppeal = useCallback(() => {
    if (sending) return;
    setSending(true);
    setAppealError(null);
    void (async () => {
      try {
        const res = await blockedApi.appeal({ text: appealText });
        if (!mounted.current) return;
        if (res.ok && res.data.success) {
          setAppealSentAt(new Date());
          setSecondsUntilAppeal(COOLDOWN_SECONDS);
        } else {
          // The backend's own objection when it sent one (the route forwards it), else iOS's words.
          // A 200 with `success: false` has no message to show, so it lands on the fallback too.
          const fromBackend = res.ok ? "" : (res.data.error?.trim() ?? "");
          setAppealError(fromBackend === "" ? "Couldn't send the appeal. Please try again." : fromBackend);
        }
      } catch {
        if (mounted.current) setAppealError("Couldn't send the appeal. Check your connection and try again.");
      } finally {
        if (mounted.current) setSending(false);
      }
    })();
  }, [appealText, sending]);

  return {
    blockCase,
    loading,
    fetchFailed,
    secondsUntilRefresh,
    refresh,
    appealText,
    setAppealText,
    secondsUntilAppeal,
    appealSentAt,
    appealError,
    sending,
    sendAppeal,
  };
}

export { APPEAL_MAX_LENGTH };

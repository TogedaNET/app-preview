"use client";

// One report, from the reason list to the sent page (iOS's `NavigationStack` inside the report
// sheet). The sheet keeps one frame and swaps the page inside it, as the join sheets do.

import { useCallback, useEffect, useRef, useState } from "react";
import { usePageStack } from "~/hooks/usePageStack";
import { failureMessage } from "~/lib/app-api/errors";
import { reportsApi } from "~/lib/app-api/reports";
import type { ReportKind } from "~/lib/validation/report";
import { canSubmit, emptyAnswers, type ReportAnswers, warningFor } from "../logic/report";
import type { ReasonLeaf } from "../logic/tree";
import { useEvidence } from "./useEvidence";

export type ReportPage = { kind: "reasons" } | { kind: "reason"; reasonId: string } | { kind: "sent" };

export type ReportTarget = { kind: ReportKind; id: string };

const FAILED = "Couldn't send your report. Please try again.";

/** How long the sent page stays before the sheet closes, which is iOS's own pause. */
const SENT_PAUSE_MS = 1000;

export function useReportFlow({ target, onClose }: { target: ReportTarget; onClose: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const clearError = useCallback(() => setError(null), []);
  const nav = usePageStack<ReportPage, never>(() => ({ stack: [{ kind: "reasons" }], journey: [] }), clearError);
  const evidence = useEvidence();
  const [answers, setAnswers] = useState<ReportAnswers>(emptyAnswers);
  const [warning, setWarning] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  /**
   * Which leaf the answers and photos belong to. Back and into the same reason again keeps what was
   * typed; a different reason starts clean. iOS keeps them only on its text pages, where the parent
   * view holds the state — its photo, scam and in-person pages are their own views, so SwiftUI
   * throws their answers away on the way back. Losing a written account and re-attached photos to a
   * mis-tap is the worse of the two, so the web keeps them on every page.
   */
  const openLeaf = useRef<string | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  /** Opens a reason's page, starting fresh when it is a different reason than last time. */
  const open = useCallback(
    (leaf: ReasonLeaf) => {
      if (openLeaf.current !== leaf.id) {
        setAnswers(emptyAnswers());
        evidence.reset();
      }
      openLeaf.current = leaf.id;
      setWarning(null);
      nav.push({ kind: "reason", reasonId: leaf.id });
    },
    [evidence, nav],
  );

  const answer = useCallback((fields: Partial<ReportAnswers>) => {
    setWarning(null);
    setAnswers((current) => ({ ...current, ...fields }));
  }, []);

  const back = useCallback(() => {
    setWarning(null);
    nav.back();
  }, [nav]);

  const submit = useCallback(
    async (leaf: ReasonLeaf) => {
      if (!canSubmit(leaf, answers, evidence.busy)) {
        // Set, not toggled: iOS's `displayWarrning.toggle()` hides the explanation on a second press.
        setWarning(warningFor(leaf, answers));
        return;
      }
      setSending(true);
      setError(null);
      try {
        const comment = answers.comment.trim();
        const urls = leaf.allowsEvidence ? evidence.urls : [];
        const res = await reportsApi.send({
          kind: target.kind,
          id: target.id,
          reason: leaf.id,
          option: answers.option ?? undefined,
          comment: comment === "" ? undefined : comment,
          evidence: urls.length > 0 ? urls : undefined,
        });
        if (res.ok) nav.replaceAll({ kind: "sent" });
        else setError(failureMessage(res, FAILED));
      } catch {
        setError(FAILED);
      } finally {
        setSending(false);
      }
    },
    [answers, evidence.busy, evidence.urls, nav, target],
  );

  // The sent page closes the sheet by itself, keeping iOS's one-second pause and giving it a purpose.
  const sent = nav.page.kind === "sent";
  useEffect(() => {
    if (!sent) return;
    const timer = setTimeout(() => onCloseRef.current(), SENT_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [sent]);

  return {
    page: nav.page,
    /** Null on the first page, so the header shows no Back there. */
    onBack: nav.stack.length > 1 && !sent ? back : null,
    answers,
    answer,
    warning,
    error,
    sending,
    evidence,
    open,
    submit,
  };
}

export type ReportFlow = ReturnType<typeof useReportFlow>;

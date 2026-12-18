"use client";

import { Banner } from "~/components/ui/Banner";
import { Button } from "~/components/ui/Button";
import { Sheet } from "~/components/ui/Sheet";
import { type ReportFlow, type ReportTarget, useReportFlow } from "../hooks/useReportFlow";
import { canSubmit } from "../logic/report";
import { findReason, type ReasonLeaf } from "../logic/tree";
import { ReasonList, ReasonPage, ReportSent } from "./ReasonPages";

/**
 * Reporting an event, a club or a person (iOS `ReportEventView`, `ReportClubView`,
 * `ReportUserView`). One sheet with the reason list, the page the chosen reason opens, and the
 * sent page; iOS walks the same tree in a `NavigationStack` inside its own sheet.
 *
 * There is no progress bar: a tree has no step count (ui-adaptation § sheets).
 */
export function ReportSheet({ kind, id, onClose }: ReportTarget & { onClose: () => void }) {
  const target: ReportTarget = { kind, id };
  const flow = useReportFlow({ target, onClose });
  const leaf = flow.page.kind === "reason" ? findReason(kind, flow.page.reasonId) : null;

  return (
    <Sheet
      title="Report"
      onClose={onClose}
      onBack={flow.onBack}
      busy={flow.sending}
      footer={leaf ? <Footer leaf={leaf} flow={flow} /> : undefined}
    >
      {flow.page.kind === "sent" ? (
        <ReportSent />
      ) : leaf ? (
        <ReasonPage leaf={leaf} flow={flow} />
      ) : (
        <ReasonList kind={kind} onPick={flow.open} />
      )}
    </Sheet>
  );
}

function Footer({ leaf, flow }: { leaf: ReasonLeaf; flow: ReportFlow }) {
  // An upload in flight disables the button outright, as iOS does; an unfinished page keeps it
  // clickable so the press can say what is missing instead of dead-ending.
  const uploading = leaf.allowsEvidence && flow.evidence.busy;
  const allowed = canSubmit(leaf, flow.answers, flow.evidence.busy);

  return (
    <div className="space-y-3">
      {flow.error && <Banner tone="error">{flow.error}</Banner>}
      <Button
        fullWidth
        size="lg"
        loading={flow.sending}
        loadingLabel="Reporting…"
        disabled={uploading}
        softDisabled={!allowed && !uploading}
        onClick={() => void flow.submit(leaf)}
      >
        Report
      </Button>
    </div>
  );
}

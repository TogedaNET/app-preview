"use client";

import { Icon } from "~/components/ui/Icon";
import { RadioGroup } from "~/components/ui/RadioGroup";
import { SuccessCheck } from "~/components/ui/SuccessCheck";
import { TextArea } from "~/components/ui/TextArea";
import { MAX_REPORT_COMMENT, type ReportKind } from "~/lib/validation/report";
import type { ReportFlow } from "../hooks/useReportFlow";
import { ANONYMITY_NOTE, OTHER_OPTION, type ReasonLeaf, reasonsFor } from "../logic/tree";
import { EvidencePicker } from "./EvidencePicker";

/** iOS's detail box: label, placeholder and the two sentences under it (`InPersonUserReportView`). */
const DETAIL_LABEL = "Give us more details";
const DETAIL_PLACEHOLDER = "Describe in detail what happened";
const DETAIL_HINTS = [
  "Describe what happened in as much detail as you can — when, where, and who was involved. The more detail you share, the more we can do. Without enough information, we may not be able to take action.",
  "If other people were involved, please ask them to report and describe the incident too, so we can take the appropriate measures.",
];

const ROW =
  "flex min-h-12 w-full items-center gap-3 px-3.5 py-3 text-left text-sm font-semibold text-fg transition-colors hover:bg-fill focus-visible:bg-fill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus";

/** The sheet's first page: the anonymity note and one row per reason (SPEC rules 1-3). */
export function ReasonList({ kind, onPick }: { kind: ReportKind; onPick: (leaf: ReasonLeaf) => void }) {
  return (
    <div>
      <p className="text-sm leading-relaxed text-fg-muted">{ANONYMITY_NOTE[kind]}</p>
      <ul className="mt-4 overflow-hidden rounded-2xl border border-hairline">
        {reasonsFor(kind).map((leaf, i) => (
          <li key={leaf.id} className={i > 0 ? "border-t border-hairline" : ""}>
            <button type="button" onClick={() => onPick(leaf)} className={ROW}>
              <span className="min-w-0 flex-1">{leaf.label}</span>
              <Icon name="chevron-right" className="h-4 w-4 shrink-0 text-fg-muted" strokeWidth={2} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** What one reason asks for: a comment, a choice, or a choice plus a required account of it. */
export function ReasonPage({ leaf, flow }: { leaf: ReasonLeaf; flow: ReportFlow }) {
  const { answers, answer, warning } = flow;
  const page = leaf.page;

  if (page.kind === "text") {
    return (
      <div className="space-y-4">
        <h3 className="text-base font-semibold text-fg">{page.title}</h3>
        <TextArea
          label="Would you like to tell us more?"
          placeholder="Comment"
          rows={5}
          value={answers.comment}
          maxLength={MAX_REPORT_COMMENT}
          showCount
          onChange={(e) => answer({ comment: e.target.value })}
        />
        {leaf.allowsEvidence && <EvidencePicker evidence={flow.evidence} />}
      </div>
    );
  }

  if (page.kind === "photos") {
    return (
      <RadioGroup
        legend={page.heading}
        value={answers.option}
        options={page.options}
        onChange={(option) => answer({ option })}
        error={warning ?? undefined}
      />
    );
  }

  if (page.kind === "scam") {
    return (
      <div className="space-y-4">
        <RadioGroup
          legend={page.heading}
          value={answers.option}
          options={page.options}
          onChange={(option) => answer({ option })}
          error={warning ?? undefined}
        />
        {/* iOS reveals the comment box for "Other" alone, and sends it as the whole description. */}
        {answers.option === OTHER_OPTION && (
          <TextArea
            label="Tell us what happened?"
            placeholder="Comment"
            rows={4}
            value={answers.comment}
            maxLength={MAX_REPORT_COMMENT}
            showCount
            onChange={(e) => answer({ comment: e.target.value })}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-base font-semibold text-fg">{page.heading}</h3>
        <p className="mt-1.5 text-xs leading-relaxed text-fg-muted">{page.footnote}</p>
      </div>
      <RadioGroup
        legend={page.heading}
        legendHidden
        value={answers.option}
        options={page.options}
        onChange={(option) => answer({ option })}
        // Before a choice the warning is about the choice; after it, about the account of it.
        error={answers.option === null ? (warning ?? undefined) : undefined}
      />
      {answers.option !== null && (
        <>
          <div>
            <TextArea
              label={DETAIL_LABEL}
              placeholder={DETAIL_PLACEHOLDER}
              rows={5}
              value={answers.comment}
              maxLength={MAX_REPORT_COMMENT}
              showCount
              onChange={(e) => answer({ comment: e.target.value })}
              error={warning ?? undefined}
            />
            {DETAIL_HINTS.map((hint) => (
              <p key={hint} className="mt-2 text-xs leading-relaxed text-fg-muted">
                {hint}
              </p>
            ))}
          </div>
          <EvidencePicker evidence={flow.evidence} />
        </>
      )}
    </div>
  );
}

/** The last page: iOS waits a second in silence, the web says what happened in it (SPEC D2). */
export function ReportSent() {
  return (
    <div className="flex flex-col items-center gap-3 py-8">
      <SuccessCheck />
      <p aria-live="polite" className="text-base font-semibold text-fg">
        Report sent
      </p>
    </div>
  );
}

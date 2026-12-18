// The rules a report obeys: when it may be sent, what the person is told when it may not, and how
// the one `description` field is composed. Pure, and shared by the sheet and the route — the route
// re-checks every gate, because the browser is never trusted with the composed description
// (SPEC rule 26).
import type { ParticipantStatus, Report } from "~/lib/api/types";
import type { ReportKind } from "~/lib/validation/report";
import { findOption, OTHER_OPTION, type ReasonLeaf } from "./tree";

/** What the person has filled in on a leaf's page. */
export type ReportAnswers = {
  /** The chosen radio, or null on a text page and before a choice. */
  option: string | null;
  comment: string;
  /** The URLs of the photos that uploaded successfully (SPEC rule 18). */
  evidence: string[];
};

export const emptyAnswers = (): ReportAnswers => ({ option: null, comment: "", evidence: [] });

/**
 * Whether Report may be pressed (SPEC rules 10-12).
 * A text page always may, even with an empty comment: iOS's button has no gate
 * (`GeneralSubmitReportView.swift:81-104`). An upload in flight blocks every page that takes
 * evidence (`InPersonUserReportView.swift:194`).
 */
export function canSubmit(leaf: ReasonLeaf, answers: ReportAnswers, uploading = false): boolean {
  if (leaf.allowsEvidence && uploading) return false;
  switch (leaf.page.kind) {
    case "text":
      return true;
    case "photos":
    case "scam":
      return answers.option !== null;
    case "inPerson":
      return answers.option !== null && answers.comment.trim().length > 0;
  }
}

/**
 * What a blocked Report button reveals, verbatim from iOS — singular on two pages, plural on the
 * third (`InappropriatePhotoReport.swift:151-153`, `EventScamReportView.swift:205-207`,
 * `InPersonUserReportView.swift:150-152`). Null when the report may be sent.
 */
export function warningFor(leaf: ReasonLeaf, answers: ReportAnswers): string | null {
  switch (leaf.page.kind) {
    case "text":
      return null;
    case "photos":
    case "scam":
      return answers.option === null ? "Please select one of the option." : null;
    case "inPerson":
      if (answers.option === null) return "Please select one of the options.";
      if (answers.comment.trim().length === 0) return "Please tell us what happened so we can take action.";
      return null;
  }
}

/**
 * The single `description` the backend stores (SPEC rules 5, 7, 9, 12, 19).
 *
 * The comment is trimmed, which iOS does not do on the scam and text pages; it is invisible to the
 * person and keeps a whitespace-only comment from reading as a description. Evidence URLs are
 * appended to the text because `ReportDto` has nowhere else to put them
 * (`InPersonUserReportView.swift:201-204`).
 */
export function composeDescription(leaf: ReasonLeaf, answers: ReportAnswers): string {
  const comment = answers.comment.trim();
  const option = answers.option === null ? null : findOption(leaf, answers.option);
  let description: string;
  switch (leaf.page.kind) {
    case "text":
      description = comment;
      break;
    case "photos":
      description = option?.label ?? "";
      break;
    case "scam":
      description = option?.id === OTHER_OPTION ? comment : (option?.label ?? "");
      break;
    case "inPerson":
      if (option === null) description = comment;
      else if (option.id === OTHER_OPTION) description = comment;
      else description = `${option.label}: ${comment}`;
      break;
  }
  if (leaf.allowsEvidence && answers.evidence.length > 0) {
    description += `\n\nEvidence:\n${answers.evidence.join("\n")}`;
  }
  return description;
}

/** Exactly one target field is sent; the other two are absent (SPEC rule 14). */
export function targetField(kind: ReportKind, id: string): Pick<Report, "reportedPost" | "reportedClub" | "reportedUser"> {
  switch (kind) {
    case "event":
      return { reportedPost: id };
    case "club":
      return { reportedClub: id };
    case "user":
      return { reportedUser: id };
  }
}

/** The body the backend receives. */
export function buildReport(kind: ReportKind, id: string, leaf: ReasonLeaf, answers: ReportAnswers): Report {
  return {
    reportType: leaf.reportType,
    description: composeDescription(leaf, answers),
    ...targetField(kind, id),
  };
}

/**
 * Which rows the ⋯ menu shows (SPEC rules 21, 22, 25). An owner reports nothing of their own, and
 * only an event can be hidden, only by someone who is not going to it (`EventView.swift:607, 621`).
 */
export function menuRows(
  kind: ReportKind,
  viewer: { isOwner: boolean; status?: ParticipantStatus | "NONE" | null },
): { report: boolean; hide: boolean } {
  if (viewer.isOwner) return { report: false, hide: false };
  return { report: true, hide: kind === "event" && viewer.status !== "PARTICIPATING" };
}

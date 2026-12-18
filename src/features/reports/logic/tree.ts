// The three reason trees, row by row from iOS's report views (ticket 2.5). Pure data and lookups:
// the sheet draws from it, and the route resolves the ids it is sent against its own copy, so a
// browser can never pair one reason's label with another's report type (SPEC rule 26).
//
// Every label that ends up inside the report's description is byte-identical to the iOS string,
// misspellings included, so one moderation queue reads one vocabulary whichever app filed the
// report (SPEC D1). Labels only the reporter ever reads are corrected.
import type { ReportType } from "~/lib/api/types";
import type { ReportKind } from "~/lib/validation/report";

/** A radio choice inside a leaf. Its label is sent, so it stays verbatim. */
export type ReasonOption = { id: string; label: string };

/** The option id that reveals a free-text box, on the scam and in-person pages. */
export const OTHER_OPTION = "other";

/** The page a leaf opens, and the copy that page asks with. */
export type ReasonPage =
  | { kind: "text"; title: string }
  | { kind: "photos"; heading: string; options: ReasonOption[] }
  | { kind: "scam"; heading: string; options: ReasonOption[] }
  | { kind: "inPerson"; heading: string; footnote: string; options: ReasonOption[] };

/** A row in the sheet's first list. */
export type ReasonLeaf = {
  id: string;
  label: string;
  reportType: ReportType;
  page: ReasonPage;
  /** Up to ten photos may be attached (iOS `allowsEvidence`). */
  allowsEvidence: boolean;
};

/** `InappropriatePhotoReport.swift:71-149`, in display order, which is not the Swift enum's order. */
const PHOTOS_PAGE: ReasonPage = {
  kind: "photos",
  heading: "Tell us more! What makes it inappropriate?",
  options: [
    { id: "hate-speech", label: "Promotes hate speech or harrassment" },
    { id: "nudity", label: "Nudity or sexual activity" },
    { id: "intellectual-property", label: "Intellectual property infingent" },
    { id: "violence", label: "Promotes violence or criminal organizations" },
  ],
};

/** `EventScamReportView.swift:71-189`. */
const SCAM_PAGE: ReasonPage = {
  kind: "scam",
  heading: "How did they scam you?",
  options: [
    { id: "unheld-charged", label: "The event did not happened and I was charged" },
    { id: "unheld", label: "The event did not happened" },
    { id: "misleading", label: "Misleading title or content" },
    { id: "alternative-payment", label: "The event promotes alternative payment methods" },
    { id: "host-absent", label: "The Host did not show up" },
    { id: OTHER_OPTION, label: "Other" },
  ],
};

/** `InPersonUserReportView.swift:67-126`. */
const IN_PERSON_PAGE: ReasonPage = {
  kind: "inPerson",
  heading: "Tell us what happened?",
  footnote:
    "Togeda isn't an emergency service. If you're in danger or something is happening right now, please contact your local police or emergency services first.",
  options: [
    { id: "harassed", label: "I was harrased" },
    { id: "hurt", label: "I was physically hurt" },
    { id: OTHER_OPTION, label: "Other" },
  ],
};

const photos: ReasonLeaf = {
  id: "photos",
  label: "Inappropriate photos",
  reportType: "INAPPROPRIATE_PHOTOS",
  page: PHOTOS_PAGE,
  allowsEvidence: false,
};

const abusiveText: ReasonLeaf = {
  id: "abusive-text",
  label: "Abusive text",
  reportType: "ABUSIVE_TEXT",
  // iOS titles this page "Report Case: AbusiveText" (SPEC D1).
  page: { kind: "text", title: "Report Case: Abusive Text" },
  allowsEvidence: false,
};

const advertising: ReasonLeaf = {
  id: "advertising",
  // iOS spells both the row and the page "Advertizing" (SPEC D1); the row is never sent.
  label: "Advertising",
  reportType: "ADVERTISING",
  page: { kind: "text", title: "Report Case: Advertising" },
  allowsEvidence: false,
};

const other: ReasonLeaf = {
  id: OTHER_OPTION,
  label: "Other",
  reportType: "OTHER",
  page: { kind: "text", title: "Report Case: Other" },
  allowsEvidence: false,
};

/**
 * The reason rows of each tree, in iOS's order.
 * - event: `ReportEventView.swift:56-119, 130-180`
 * - club: the event tree without Scam (`ReportClubView.swift:58-108, 114-161`)
 * - user: `ReportUserView.swift:54-117, 123-173`
 */
export const REPORT_TREES: Record<ReportKind, readonly ReasonLeaf[]> = {
  event: [
    photos,
    abusiveText,
    advertising,
    { id: "scam", label: "Scam", reportType: "SCAM", page: SCAM_PAGE, allowsEvidence: false },
    other,
  ],
  club: [photos, abusiveText, advertising, other],
  user: [
    photos,
    {
      id: "fake-profile",
      label: "Fake profile",
      reportType: "FAKE_PROFILE",
      page: { kind: "text", title: "Report Case: Fake Profile" },
      allowsEvidence: false,
    },
    {
      id: "impersonation",
      label: "Impersonation",
      reportType: "IMPERSONATION",
      page: { kind: "text", title: "Report Case: Impersonation" },
      allowsEvidence: false,
    },
    {
      id: "in-person",
      label: "Something that they did in person",
      reportType: "ISSUE_IN_PERSON",
      page: IN_PERSON_PAGE,
      allowsEvidence: true,
    },
    // Only on the user tree does Other take evidence (`ReportUserView.swift:160`).
    { ...other, allowsEvidence: true },
  ],
};

/**
 * The note under the sheet's title. iOS writes "anonymus" in both (SPEC D1), and only the event and
 * club trees carry the emergency sentence (`ReportEventView.swift:44-50`, `ReportUserView.swift:44-48`).
 */
export const ANONYMITY_NOTE: Record<ReportKind, string> = {
  event:
    "Your report is anonymous. Also if someone is in immediate danger, call the local emergency services - don't wait.",
  club: "Your report is anonymous. Also if someone is in immediate danger, call the local emergency services - don't wait.",
  user: "Your report is anonymous.",
};

export function reasonsFor(kind: ReportKind): readonly ReasonLeaf[] {
  return REPORT_TREES[kind];
}

/** The leaf with this id on this kind's tree, or null: an id from another tree does not resolve. */
export function findReason(kind: ReportKind, reasonId: string): ReasonLeaf | null {
  return REPORT_TREES[kind].find((leaf) => leaf.id === reasonId) ?? null;
}

/** A leaf's radio choices; a text page has none. */
export function pageOptions(page: ReasonPage): readonly ReasonOption[] {
  return page.kind === "text" ? [] : page.options;
}

/** The option with this id on this leaf, or null. */
export function findOption(leaf: ReasonLeaf, optionId: string): ReasonOption | null {
  return pageOptions(leaf.page).find((option) => option.id === optionId) ?? null;
}

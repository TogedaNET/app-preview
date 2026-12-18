// The report field rules the sheet and the route both check (ticket 2.5), so the server never
// relies on the browser having checked. Pure zod-free constants: safe anywhere.

/** What is being reported. Exactly one target per report (SPEC rule 14). */
export const REPORT_KINDS = ["event", "club", "user"] as const;

export type ReportKind = (typeof REPORT_KINDS)[number];

/** At most ten evidence photos (iOS `ReportEvidenceViewModel.swift:21`). */
export const MAX_EVIDENCE = 10;

/**
 * `ReportDto.description` has no `maxLength` on the spec and iOS caps nothing, so this is the
 * repo's own free-text ceiling, the one 1.6's appeal already uses.
 */
export const MAX_REPORT_COMMENT = 4000;

/**
 * The longest an evidence URL may be. Our own presigned bucket URLs are about 110 characters; this
 * leaves room and still keeps the composed description inside the comment ceiling above.
 */
export const MAX_PHOTO_URL = 300;

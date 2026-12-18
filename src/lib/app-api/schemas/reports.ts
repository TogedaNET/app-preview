// What the report route accepts (ticket 2.5). Pure zod: safe anywhere.
// The browser sends ids and text, never a report type or a composed description: the route resolves
// the ids against its own copy of the reason tree (SPEC rule 26).
import { z } from "zod";
import { isPhotoUrl } from "~/lib/media/photos";
import { id } from "~/lib/validation/params";
import { MAX_EVIDENCE, MAX_PHOTO_URL, MAX_REPORT_COMMENT, REPORT_KINDS } from "~/lib/validation/report";

/** `/api/reports/[kind]/[id]`: what is being reported. */
export const reportTargetParams = z.object({ kind: z.enum(REPORT_KINDS), id });

export const reportSchema = z.object({
  /** A leaf id of that kind's tree; the route refuses one it doesn't know. */
  reason: id,
  /** A radio choice on that leaf, where it has any. */
  option: id.optional(),
  comment: z.string().trim().max(MAX_REPORT_COMMENT, `A report is at most ${MAX_REPORT_COMMENT} characters`).optional(),
  /**
   * The photos that uploaded successfully. Each must be one of our own bucket URLs: without that
   * check a reporter could put any link into a string a moderator reads and clicks. The length cap
   * matters too — these end up in the same `description` as the comment, so without it the 4000
   * characters above could be walked around with ten enormous URLs on our own host.
   */
  evidence: z
    .array(z.string().max(MAX_PHOTO_URL, "That isn't a photo we uploaded").refine(isPhotoUrl, "That isn't a photo we uploaded"))
    .max(MAX_EVIDENCE, `At most ${MAX_EVIDENCE} photos`)
    .optional(),
});

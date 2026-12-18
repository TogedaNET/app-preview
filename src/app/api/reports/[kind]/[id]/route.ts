import { NextResponse } from "next/server";
import { buildReport, canSubmit } from "~/features/reports/logic/report";
import { findOption, findReason } from "~/features/reports/logic/tree";
import { reportSchema, reportTargetParams } from "~/lib/app-api/schemas/reports";
import type { SuccessResponse } from "~/lib/app-api/types/common";
import { defineRoute } from "~/lib/http/defineRoute";
import { badRequest } from "~/lib/http/route-helpers";

/**
 * Reporting an event, a club or a person (ticket 2.5, iOS `Core/Report/`).
 *
 * The browser sends ids and text. This route owns the mapping to a `reportType` and composes the
 * one `description` the backend stores, from its own copy of the reason tree — so a browser cannot
 * pair one reason's label with another's type, and cannot put an arbitrary URL into a string a
 * moderator reads (SPEC rules 26, 27). The reporter is the verified session, never a body field.
 */
export const POST = defineRoute({
  // Reporting is cheap for us and costly to moderate: nobody files five real reports a minute.
  rateLimit: { key: "reports:send", perMinute: 5 },
  auth: "user",
  params: reportTargetParams,
  body: reportSchema,
  async handler({ api, params, body }) {
    const leaf = findReason(params.kind, body.reason);
    if (!leaf) return badRequest("We don't know that reason");
    if (body.option !== undefined && !findOption(leaf, body.option)) return badRequest("We don't know that option");

    const answers = { option: body.option ?? null, comment: body.comment ?? "", evidence: body.evidence ?? [] };
    // The page's own gate, checked again here: iOS's views decide this, and ours must not be trusted.
    if (!canSubmit(leaf, answers)) return badRequest("Please finish the report before sending it");

    await api.reports.sendReport(buildReport(params.kind, params.id, leaf, answers));
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  // The backend's refusals here are shape and state messages, not words written for the reporter.
  // A 409 means the report is already on file, which is what the person wanted.
  errors: { fallback: "Couldn't send your report. Please try again.", forwardMessage: false, conflictIsSuccess: true },
});

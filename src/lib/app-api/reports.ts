// Filing a report (ticket 2.5). One function per route; safe for client components.
import { call, postJson, q } from "./core";
import type { ReportRequest } from "./types/reports";
import type { SuccessResponse } from "./types/common";

export const reportsApi = {
  send: ({ kind, id, ...report }: ReportRequest) =>
    call<SuccessResponse>(`/api/reports/${kind}/${q(id)}`, postJson(report)),
};

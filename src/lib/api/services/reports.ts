import "server-only";
import type { ApiClient } from "../client";
import { unwrap } from "../errors";
import type { Report } from "../types";

/** Spec tag report-controller. Each function is named after its operationId. */
export const reportsService = (client: ApiClient) => ({
  sendReport: (body: Report) => unwrap("sendReport", client.POST("/report", { body })),
});

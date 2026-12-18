// Our own /api/reports route: the types both sides check against.
// Types only: safe for client components.
import type { z } from "zod";
import type { ReportKind } from "~/lib/validation/report";
import type { reportSchema } from "../schemas/reports";

/** The browser passes the target with the body; the client puts it in the path. */
export type ReportRequest = { kind: ReportKind; id: string } & z.input<typeof reportSchema>;

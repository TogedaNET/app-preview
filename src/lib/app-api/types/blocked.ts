// The /api/blocked routes (ticket 1.6). Each route answers with NextResponse.json<T>() and
// ../core.ts returns the same T. Types only: safe for client components.
import type { Schemas } from "~/lib/api/types";

/**
 * The live case, as `/api/blocked/case` answers it: `BlockCaseStatusDto` whole, which is already only
 * these three fields. The case id and the person's email are not echoed — the page has them from the
 * cookie, and the id never travels in a URL or a body.
 *
 * `status === "active"` means the block has been **lifted**.
 */
export type BlockCaseResponse = Pick<Schemas["BlockCaseStatusDto"], "status" | "caseDescription" | "blockedUntil">;

/** `/api/blocked/appeal`: the backend's `SuccessDto`. */
export type AppealResponse = Pick<Schemas["SuccessDto"], "success">;

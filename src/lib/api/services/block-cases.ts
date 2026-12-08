import "server-only";
import type { ApiClient } from "../client";
import { unwrap } from "../errors";
import type { Schemas } from "../types";

/**
 * Spec tag block-case-controller. Each function is named after its operationId.
 *
 * Both operations have no `security:` in the spec, so they are called through `publicApi()` — which
 * is what makes ticket 1.6 possible at all: a banned person is signed out, and still has to be able
 * to read their case and appeal.
 *
 * `submitDeviceCheckToken` is deliberately not wrapped: it wants an Apple DeviceCheck or Play
 * Integrity token, and a browser can produce neither (backend ticket B6).
 *
 * The admin half of this tag (`getCase`, `listAppeals`, `approveAppeal`, `rejectAppeal`,
 * `unblockUser`) is Togeda staff tooling and stays off the web (CLAUDE.md § Not on the web).
 */
export const blockCasesService = (client: ApiClient) => ({
  /**
   * The case's status, reason and end date. `status === "active"` means the block has been **lifted**
   * — the one condition that lets a person off `/blocked` (iOS `BlockedDeviceView.swift:264`).
   */
  fetchBlockCase: (caseId: string) =>
    unwrap("fetchBlockCase", client.GET("/block-cases/{caseId}", { params: { path: { caseId } } })),

  /** Submits an appeal, or replaces the one already on the case. */
  appeal: (caseId: string, body: Schemas["AppealRequestDto"]) =>
    unwrap("appeal", client.POST("/block-cases/{caseId}/appeal", { params: { path: { caseId } }, body })),
});

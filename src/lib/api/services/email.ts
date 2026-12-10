import "server-only";
import type { ApiClient } from "../client";
import { unwrap } from "../errors";
import type { Schemas } from "../types";

/** Spec tag email-controller. Each function is named after its operationId. */
export const emailService = (client: ApiClient) => ({
  /**
   * The optional note someone leaves when deleting their account. iOS calls it `userSendsUsEmail`
   * and sends a composed support block, not the raw text (`UserSettingsView.swift:224-250`);
   * `features/settings/logic/support-block.ts` composes ours. `feedback` is `maxLength: 2000`.
   */
  submitAccountDeletionFeedback: (body: Schemas["AccountDeletionFeedbackDto"]) =>
    unwrap("submitAccountDeletionFeedback", client.POST("/email/accountDeletionFeedback", { body })),
});

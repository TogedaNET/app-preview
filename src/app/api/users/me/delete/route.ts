import { NextResponse } from "next/server";
import { blocksDeletion, isDeleteConfirmed } from "~/features/settings/logic/delete-confirmation";
import { composeSupportBlock } from "~/features/settings/logic/support-block";
import { CognitoError, cognitoRevokeToken } from "~/lib/auth/cognito";
import { sessionCookies } from "~/lib/auth/cookies";
import { APP_VERSION } from "~/lib/config/version";
import { defineRoute } from "~/lib/http/defineRoute";
import { deleteAccountSchema } from "~/lib/app-api/schemas/users";
import type { ErrorResponse, SuccessResponse } from "~/lib/app-api/types/common";

/** iOS `UserSettingsView.swift:220`. */
const HAS_PAID_POSTS =
  "You currently have one or more active paid events. Please complete them before proceeding.";

const FALLBACK = "Couldn't delete your account. Please try again.";

/**
 * Deletes the signed-in person's account, in iOS's own order (`UserSettingsView.swift:205-262`):
 * the paid-events check, then the optional feedback, then the deletion.
 *
 * **One route, not three.** The typed "{FirstName} Delete" phrase is re-checked here against the
 * person's real first name, because a gate only the browser enforces is not a gate; and the
 * `hasPaidPosts` check cannot be skipped by calling a later step directly. The session cookies are
 * cleared by the same answer that deletes the account, so the browser cannot be left holding a
 * session for an account that no longer exists.
 *
 * **The feedback is best effort.** iOS awaits it in the same `Task` with no `catch`, so any failure
 * — including a composed string over the spec's `maxLength: 2000`, which its unbounded field allows
 * — throws before `deleteUser` runs and the person silently keeps their account (SPEC §0). The note
 * is optional; a failed email must never block the thing they actually asked for.
 */
export const POST = defineRoute({
  rateLimit: { key: "users:me:delete", perMinute: 5 },
  auth: "user",
  body: deleteAccountSchema,
  async handler({ api, body, req, user }) {
    const me = await api.users.getUserInfo(user.sub);

    if (!isDeleteConfirmed(body.confirmation, me.firstName)) {
      return NextResponse.json<ErrorResponse>(
        { error: "That confirmation doesn't match.", code: "ConfirmationMismatch" },
        { status: 400 },
      );
    }

    // iOS checks this on the press, not on page load, so the answer is fresh.
    const paid = await api.users.hasPaidPosts();
    if (blocksDeletion(paid.data)) {
      return NextResponse.json<ErrorResponse>({ error: HAS_PAID_POSTS, code: "HasPaidPosts" }, { status: 409 });
    }

    const note = body.feedback.trim();
    if (note !== "") {
      try {
        await api.email.submitAccountDeletionFeedback({
          feedback: composeSupportBlock(
            note,
            {
              firstName: me.firstName,
              lastName: me.lastName,
              email: me.email,
              id: me.id,
              gender: me.gender,
              birthDate: me.birthDate,
              city: me.location.city,
              country: me.location.country,
            },
            { appVersion: APP_VERSION, userAgent: req.headers.get("user-agent") ?? "" },
          ),
        });
      } catch {
        console.warn("[users:me:delete] the deletion feedback didn't send; deleting anyway");
      }
    }

    await api.users.deleteUser();

    const res = NextResponse.json<SuccessResponse>({ success: true });
    const refreshToken = req.cookies.get(sessionCookies.names.refresh)?.value;
    if (refreshToken) {
      try {
        await cognitoRevokeToken(refreshToken);
      } catch (err) {
        console.warn(
          `[users:me:delete] revoke failed: ${err instanceof CognitoError ? err.code : err instanceof Error ? err.name : "unknown"}`,
        );
      }
    }
    sessionCookies.clear(res.cookies);
    sessionCookies.clearLegacy(res.cookies);
    return res;
  },
  errors: { fallback: FALLBACK, forwardMessage: false },
});

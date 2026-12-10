import { NextResponse } from "next/server";
import type { Schemas } from "~/lib/api/types";
import { readBlockCase } from "~/lib/auth/block-case";
import { defineRoute } from "~/lib/http/defineRoute";
import { appealSchema } from "~/lib/app-api/schemas/blocked";
import type { AppealResponse } from "~/lib/app-api/types/blocked";
import type { ErrorResponse } from "~/lib/app-api/types/common";

/**
 * Sends the blocked person's appeal, replacing any previous one on the same case (ticket 1.6).
 *
 * The form carries one thing: the text. The case and the three `claimed*` values come from the
 * httpOnly cookie, whose `userId` the server wrote from a **verified session** and whose name and
 * email it wrote from the backend's own `UserInfoDto`. Identity is never read from a request body
 * (CLAUDE.md § Security, web-rules §3). iOS does the same, from the keychain
 * (`AuthService.swift:180-190`).
 */
export const POST = defineRoute({
  // Tight: each appeal reaches a human support queue. The page's own 5-minute cooldown
  // (iOS `BlockedDeviceView.swift:278`) is the real pacing; this is the flood guard behind it.
  rateLimit: { key: "blocked:appeal", perMinute: 5 },
  auth: "none",
  body: appealSchema,
  async handler({ api, req, body }) {
    const stored = readBlockCase(req.cookies);
    if (!stored?.caseId) {
      return NextResponse.json<ErrorResponse>({ error: "No case" }, { status: 404 });
    }

    const appeal = {
      text: body.text,
      claimedUserId: stored.userId,
      claimedFullName: stored.fullName,
      claimedEmail: stored.email,
    } satisfies Schemas["AppealRequestDto"];

    const result = await api.blockCases.appeal(stored.caseId, appeal);
    return NextResponse.json<AppealResponse>({ success: result.success });
  },
  // true, as iOS does (`AuthService.swift:206-216` shows the backend's message on 400, 409 and 500):
  // these refusals are about this person's own submission, and are the only way they learn why it
  // was turned down.
  errors: { fallback: "Couldn't send the appeal. Please try again.", forwardMessage: true },
});

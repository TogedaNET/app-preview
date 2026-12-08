import { NextResponse } from "next/server";
import { clearBlockCase, readBlockCase } from "~/lib/auth/block-case";
import { defineRoute } from "~/lib/http/defineRoute";
import type { BlockCaseResponse } from "~/lib/app-api/types/blocked";
import type { ErrorResponse } from "~/lib/app-api/types/common";

/** The status that means the block has been lifted (iOS `BlockedDeviceView.swift:264`). */
const ACTIVE = "active";

/**
 * The blocked person's own case: its status, the moderator's reason and when the block ends
 * (ticket 1.6). `auth: "none"` because a blocked person is signed out — that is the whole reason the
 * case lives in a cookie. The backend's operation needs no bearer either.
 *
 * **The case id comes from the cookie, not the URL.** `GET /block-cases/{caseId}` is public on the
 * backend, and `caseDescription` holds the moderator's full email about a named person, so a route
 * that took an id from the path would let anyone who guesses one read it. The browser never names the
 * case it wants.
 *
 * When the backend says `active`, this route clears the cookie on its own answer: the way off
 * `/blocked` can't be faked by the browser, and can't be missed by it either.
 */
export const GET = defineRoute({
  // One manual refresh per 5 minutes (the page's own cooldown), plus a read on mount and whenever the
  // tab comes back. 20 absorbs a frustrated person without opening the public endpoint up.
  rateLimit: { key: "blocked:case", perMinute: 20 },
  auth: "none",
  async handler({ api, req }) {
    const stored = readBlockCase(req.cookies);
    if (!stored?.caseId) {
      return NextResponse.json<ErrorResponse>({ error: "No case" }, { status: 404 });
    }

    const blockCase = await api.blockCases.fetchBlockCase(stored.caseId);
    const res = NextResponse.json<BlockCaseResponse>({
      status: blockCase.status,
      caseDescription: blockCase.caseDescription,
      blockedUntil: blockCase.blockedUntil,
    });
    if (blockCase.status === ACTIVE) clearBlockCase(res.cookies);
    return res;
  },
  // Nothing the backend says about a case lookup is written for the person; the page shows iOS's
  // "Couldn't refresh" line for every failure, and a failure never lets them off the page.
  errors: { fallback: "Couldn't refresh the case", forwardMessage: false },
});

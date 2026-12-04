import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { clubIdParams } from "~/lib/validation/params";
import type { UpdateCardResponse } from "~/lib/app-api/types/clubs";

// A SetupIntent (seti_) for a new card on the viewer's club subscription. Nothing is charged here.
export const POST = defineRoute({
  rateLimit: { key: "clubs:subscription:card", perMinute: 5 },
  auth: "user",
  params: clubIdParams,
  async handler({ api, params }) {
    return NextResponse.json<UpdateCardResponse>(await api.clubs.updateSubscriptionCard(params.clubId));
  },
  errors: { fallback: "Couldn't update your card. Please try again.", forwardMessage: true },
});

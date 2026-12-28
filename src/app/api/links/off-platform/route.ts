import { NextResponse } from "next/server";
import { offPlatformLink } from "~/features/links/logic/off-platform";
import { offPlatformCheckSchema } from "~/lib/app-api/schemas/links";
import type { OffPlatformCheckResponse } from "~/lib/app-api/types/links";
import { getAppConfig } from "~/lib/config/app-config";
import { defineRoute } from "~/lib/http/defineRoute";

/**
 * Which of these links lead off Togeda (ticket 5.3). The author's description editor asks while
 * somebody writes, so the note under the field can name the domains people will be warned about.
 *
 * **The off-platform list never leaves this server.** iOS keeps it on the device
 * (`OffPlatformLinkStore.swift`); the web's reader already has its segments shaped on the server
 * (`features/links/server/guarded-text.ts`), and an author gets verdicts instead of rules. Finding
 * the candidates needs no list at all — it is plain text work the browser does itself — so only the
 * links travel here, never the text around them. A caller learns whether a host they already thought
 * of is listed, 50 at a time; they cannot read the list back.
 *
 * It calls no backend operation: the list comes from `/app/config` through `getAppConfig()`, which
 * is cached for five minutes and never throws (ticket 0.9).
 */
export const POST = defineRoute({
  // The browser asks only when the set of links in the text changes, 300 ms after it settles, so a
  // description with a handful of links costs a handful of calls rather than one per keystroke.
  rateLimit: { key: "links:off-platform", perMinute: 30 },
  auth: "user",
  body: offPlatformCheckSchema,
  async handler({ body }) {
    const { offPlatformLinks: rules } = await getAppConfig();
    return NextResponse.json<OffPlatformCheckResponse>({
      results: body.links.map((link) => offPlatformLink(link, rules)),
    });
  },
  // No backend is involved, so there is no message written for this person.
  errors: { fallback: "Couldn't check your links right now.", forwardMessage: false },
});

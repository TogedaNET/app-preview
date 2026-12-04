// Opening the installed app (iOS URLHandler.transformURL): an /in-app share link becomes
// togedaapp://<the rest of the path>?<query> on iOS, and an intent for the same /in-app path on
// Android. Only the shapes the app handles are recognised, and every id is encoded again, so a
// crafted address can't add to the link. Pure: safe anywhere.
import { id as idSchema } from "~/lib/validation/params";

const SCHEME = "togedaapp";
const ANDROID_HOST = "api.togeda.net";
const ANDROID_PACKAGE = "net.togeda.app";

export type AppTarget =
  | { kind: "event" | "club"; id: string }
  | { kind: "tier"; clubId: string; tierId: string; action: "subscribe" | "accept-price-change" };

const validId = (value: string | null): value is string => idSchema.safeParse(value).success;

function decodeSegment(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

const TIER_LINK = /^\/in-app\/club\/([^/]+)\/tiers\/([^/]+)\/(subscribe|accept-price-change)$/;

/** What an `/in-app` address opens in the app: an event, a club or a tier link; null for anything else. */
export function appTarget(pathname: string, search: string): AppTarget | null {
  if (pathname === "/in-app/event" || pathname === "/in-app/club") {
    // Exactly one id: with two, the page and the app could open different ones.
    const ids = new URLSearchParams(search).getAll("id");
    const id = ids.length === 1 ? (ids[0] ?? null) : null;
    return validId(id) ? { kind: pathname === "/in-app/event" ? "event" : "club", id } : null;
  }
  const tier = TIER_LINK.exec(pathname);
  if (!tier) return null;
  const clubId = decodeSegment(tier[1] ?? "");
  const tierId = decodeSegment(tier[2] ?? "");
  if (!validId(clubId) || !validId(tierId)) return null;
  return { kind: "tier", clubId, tierId, action: tier[3] === "subscribe" ? "subscribe" : "accept-price-change" };
}

/** The path after `/in-app/`, as the app reads it. */
function inAppPath(target: AppTarget): string {
  if (target.kind === "tier") {
    return `club/${encodeURIComponent(target.clubId)}/tiers/${encodeURIComponent(target.tierId)}/${target.action}`;
  }
  return `${target.kind}?id=${encodeURIComponent(target.id)}`;
}

/**
 * The link that opens the app: the togedaapp:// scheme on iOS, an intent on Android. With
 * `fallbackUrl`, Android opens that page when the app isn't installed instead of the Play Store.
 */
export function appLink(target: AppTarget, platform: "ios" | "android", fallbackUrl?: string): string {
  const path = inAppPath(target);
  if (platform === "ios") return `${SCHEME}://${path}`;
  const fallback = fallbackUrl ? `S.browser_fallback_url=${encodeURIComponent(fallbackUrl)};` : "";
  return `intent://${ANDROID_HOST}/in-app/${path}#Intent;scheme=https;package=${ANDROID_PACKAGE};${fallback}end`;
}

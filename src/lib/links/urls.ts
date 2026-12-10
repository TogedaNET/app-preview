// The site's addresses: page paths, share links and canonicals. Pure: safe anywhere.

/** Where the web app lives. Share links and canonicals always point here, whatever host served the page. */
export const SITE_URL = "https://app.togeda.net";

export type EntityKind = "event" | "club";

/**
 * iOS shares a profile on a different host from events and clubs: `api.togeda.net/in-app/user?id=`,
 * which the backend answers itself (`Helpers/StringHelpers.swift:119-134`). Ticket 1.9 decides
 * whether the web keeps that or points at its own `/user/<id>` page; until then this is parity.
 */
const PROFILE_SHARE_HOST = "https://api.togeda.net";

function entityPath(kind: EntityKind, id: string): string {
  return `/${kind}/${encodeURIComponent(id)}`;
}

/** The event page: `/event/<id>`. Every internal link and return address uses it. */
export const eventPath = (id: string): string => entityPath("event", id);

/** The club page: `/club/<id>`. */
export const clubPath = (id: string): string => entityPath("club", id);

/** A person's page: `/user/<id>` (ticket 1.9 builds it; its sub-pages exist as the profile's links). */
export const userPath = (id: string): string => `/user/${encodeURIComponent(id)}`;

/**
 * The share link (iOS createURLLink): the installed app opens it, otherwise this site renders the
 * page at that address. Every share and copy-link uses it. A profile goes to iOS's own host, which
 * the backend answers (see `PROFILE_SHARE_HOST`).
 */
export function shareUrl(kind: EntityKind | "user", id: string): string {
  const host = kind === "user" ? PROFILE_SHARE_HOST : SITE_URL;
  return `${host}/in-app/${kind}?id=${encodeURIComponent(id)}`;
}

/** The page's canonical address, whichever address it was opened at (share link, legacy, query values). */
export function canonicalUrl(kind: EntityKind, id: string): string {
  return SITE_URL + entityPath(kind, id);
}

/** A backend id in the characters it uses (next.config.js `ID`): anything else isn't a legacy link. */
const LEGACY_ID = /^[A-Za-z0-9_-]{1,100}$/;

/**
 * Where a legacy address (`/event?id=<id>`, `/club?id=<id>`) lives now: its path page, without the
 * old `id`. The rest of the query comes along, so a payment that started before the move still
 * comes back with Stripe's values. Null for any other address, which then 404s as before.
 */
export function legacyRedirect(pathname: string, search: string): string | null {
  const kind = pathname === "/event" ? "event" : pathname === "/club" ? "club" : null;
  if (!kind) return null;
  const params = new URLSearchParams(search);
  const id = params.get("id");
  if (!id || !LEGACY_ID.test(id)) return null;
  params.delete("id");
  const rest = params.toString();
  return entityPath(kind, id) + (rest ? `?${rest}` : "");
}

/** The values Stripe adds to a return address after a payment or a card setup. */
export const STRIPE_RETURN_PARAMS = [
  "redirect_status",
  "payment_intent",
  "payment_intent_client_secret",
  "setup_intent",
  "setup_intent_client_secret",
] as const;

/** `url` (a path and query) without the named query values; unchanged when it has none of them. */
export function withoutParams(url: string, keys: readonly string[]): string {
  const parsed = new URL(url, "https://site.invalid");
  if (!keys.some((key) => parsed.searchParams.has(key))) return url;
  for (const key of keys) parsed.searchParams.delete(key);
  return parsed.pathname + parsed.search + parsed.hash;
}

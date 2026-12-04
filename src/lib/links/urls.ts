// The site's addresses: page paths, share links and canonicals. Pure: safe anywhere.

/** Where the web app lives. Share links and canonicals always point here, whatever host served the page. */
export const SITE_URL = "https://app.togeda.net";

export type EntityKind = "event" | "club";

function entityPath(kind: EntityKind, id: string): string {
  return `/${kind}/${encodeURIComponent(id)}`;
}

/** The event page: `/event/<id>`. Every internal link and return address uses it. */
export const eventPath = (id: string): string => entityPath("event", id);

/** The club page: `/club/<id>`. */
export const clubPath = (id: string): string => entityPath("club", id);

/**
 * The share link (iOS createURLLink): the installed app opens it, otherwise this site renders the
 * page at that address. Every share and copy-link uses it. Profiles wait for 1.9, which decides
 * their host (iOS shares them on api.togeda.net).
 */
export function shareUrl(kind: EntityKind, id: string): string {
  return `${SITE_URL}/in-app/${kind}?id=${encodeURIComponent(id)}`;
}

/** The page's canonical address, whichever address it was opened at (share link, legacy, query values). */
export function canonicalUrl(kind: EntityKind, id: string): string {
  return SITE_URL + entityPath(kind, id);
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

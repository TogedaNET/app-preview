// Our own /api/links route: what the browser receives. Types only, safe for client components.
import type { OffPlatformLinks } from "~/lib/api/types";

/** Which kind of off-platform link this is, as the backend's own list names it. */
export type OffPlatformCategory = OffPlatformLinks["rules"][number]["category"];

/**
 * A link that matched the off-platform list: the address to show and open (normalised, so a
 * scheme-less link comes back as https), what it leads to, and how its domain reads.
 *
 * The same shape as `features/links/logic/off-platform`'s `OffPlatformMatch`, declared here because
 * `lib/` may not import `features/` (ARCHITECTURE § import rules). That module's own type is
 * checked against this one, so the two cannot drift apart.
 */
export type OffPlatformMatchDto = {
  url: string;
  category: OffPlatformCategory;
  domain: string;
};

/**
 * One verdict per link that was asked about, in the same order (ticket 5.3): the match when the link
 * is flagged, `null` when it is not. Nothing about the rules that did **not** match comes back, so
 * the off-platform list cannot be read out of the answers.
 */
export type OffPlatformCheckResponse = { results: (OffPlatformMatchDto | null)[] };

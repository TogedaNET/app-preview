// Matching links against the off-platform list (iOS `Components/OffPlatformLinks/OffPlatformLinkDetection.swift`
// and `Helpers/LinkDetection.swift`). Pure: the rules come in as an argument, so this runs on the
// server, in the browser and in the tests. The list itself is server-only (`lib/config`).
import type { OffPlatformLinks } from "~/lib/api/types";

export type OffPlatformCategory = OffPlatformLinks["rules"][number]["category"];

/** A link that matched the list: the link to show and open, normalised, and what it leads to. */
export type OffPlatformMatch = {
  /** Normalised: a scheme-less link comes back as https. */
  url: string;
  category: OffPlatformCategory;
  /** Where it leads: "chat.whatsapp.com", or "Telegram app" for an app link. */
  domain: string;
};

/** The app schemes iOS names (`OffPlatformLinkDetection.swift:30`). */
const APP_NAMES: Readonly<Record<string, string>> = {
  whatsapp: "WhatsApp",
  tg: "Telegram",
  viber: "Viber",
};

/** Leads every flagged link, inside the link run so pressing it opens the warning too. */
export const OFF_PLATFORM_SIGN = "⚠︎ ";

/** `scheme:` at the start, as `URL.scheme` would read it. */
const HAS_SCHEME = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

/** Sentence punctuation after a link isn't part of it (iOS `bareHostRegex`'s trim). */
const TRAILING_PUNCTUATION = /[.,;:!?'"]+$/;

function parse(raw: string): URL | null {
  try {
    return new URL(raw);
  } catch {
    return null;
  }
}

/** The host without its trailing dot, lowercased. Empty when the URL has none. */
function hostOf(url: URL): string {
  return url.hostname.toLowerCase().replace(/\.$/, "");
}

/** "chat.whatsapp.com", or "Telegram app" for an app link (iOS `OffPlatformMatch.domain`). */
function domainOf(url: URL, schemes: readonly string[]): string {
  const scheme = url.protocol.replace(/:$/, "").toLowerCase();
  if (schemes.includes(scheme)) {
    const name = APP_NAMES[scheme];
    return name ? `${name} app` : `${scheme}://`;
  }
  const host = hostOf(url);
  if (host === "") return url.href;
  return host.startsWith("www.") ? host.slice(4) : host;
}

/**
 * Matches one link against the list, or returns null. Scheme-less links ("t.me/abc") are normalised
 * to https so they match and open, exactly as iOS does (`offPlatformLink(_:)`).
 *
 * The host matches a rule's host and every subdomain of it; empty `pathPrefixes` flags every path.
 * The first matching rule wins, so the list's order decides (Facebook groups before Facebook events).
 */
export function offPlatformLink(raw: string, links: OffPlatformLinks): OffPlatformMatch | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  // iOS normalises only when the string carries no scheme at all; "https://" stays broken.
  const url = HAS_SCHEME.test(trimmed) ? parse(trimmed) : parse(`https://${trimmed}`);
  if (!url) return null;

  const scheme = url.protocol.replace(/:$/, "").toLowerCase();
  if (links.schemes.includes(scheme)) {
    return { url: url.href, category: "CHAT", domain: domainOf(url, links.schemes) };
  }
  if (scheme !== "http" && scheme !== "https") return null;

  const host = hostOf(url);
  if (host === "") return null;
  const path = url.pathname.toLowerCase();

  const rule = links.rules.find(
    (r) =>
      (host === r.host || host.endsWith(`.${r.host}`)) &&
      (r.pathPrefixes.length === 0 || r.pathPrefixes.some((prefix) => path.startsWith(prefix))),
  );
  return rule ? { url: url.href, category: rule.category, domain: domainOf(url, links.schemes) } : null;
}

/** A link found in free text: where it starts, and the string that was written. */
export type LinkMatch = { at: number; end: number; raw: string };

/** A URL with a scheme, and a scheme-less "host.tld/path" that isn't part of an email or a longer URL. */
const SCHEME_URL = /\b[a-zA-Z][a-zA-Z0-9+.-]*:\/\/[^\s<>()[\]]+/g;
const BARE_HOST = /(?<![\w@./:-])(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s<>()[\]]*)?/gi;
/** A markdown link, whole: the label is never where the link goes. */
const MARKDOWN_LINK = /\[[^\]]*\]\([^)\s]+\)/g;
/** Just the target of a markdown link. */
const MARKDOWN_TARGET = /\]\(([^)\s]+)\)/g;

function allMatches(text: string, re: RegExp): { at: number; raw: string }[] {
  return [...text.matchAll(re)].map((m) => ({ at: m.index, raw: m[0] }));
}

/**
 * Every link candidate in free text, in text order: URLs with a scheme and scheme-less hosts, with
 * sentence punctuation trimmed off the end. Markdown link targets are **not** here — they are read
 * separately, because a markdown link's label is not where it goes (iOS `linkMatches(in:)` plus the
 * `markdownRanges` exclusion in `detectLinks(in:)`).
 */
export function linkMatches(text: string): LinkMatch[] {
  if (text === "") return [];
  const markdown = allMatches(text, MARKDOWN_LINK).map((m) => ({ at: m.at, end: m.at + m.raw.length }));
  const inMarkdown = (at: number, end: number) => markdown.some((r) => at < r.end && r.at < end);

  const found: LinkMatch[] = [];
  const add = (at: number, raw: string) => {
    const trimmed = raw.replace(TRAILING_PUNCTUATION, "");
    if (trimmed === "") return;
    const end = at + trimmed.length;
    if (inMarkdown(at, end)) return;
    if (found.some((f) => at < f.end && f.at < end)) return;
    found.push({ at, end, raw: trimmed });
  };

  for (const m of allMatches(text, SCHEME_URL)) add(m.at, m.raw);
  for (const m of allMatches(text, BARE_HOST)) add(m.at, m.raw);
  return found.sort((a, b) => a.at - b.at);
}

/**
 * Everything in free text that might be a link, in text order: bare URLs and `[label](url)` targets,
 * custom schemes included (iOS `offPlatformLinks(in:)`, which reads `detectLinks` and
 * `markdownLinkTargetRegex`). Needs no rules, so the browser can work out what to ask about
 * without the list (ticket 5.3).
 *
 * Deliberately not the same scan as `textSpans`: iOS has two of these too, and this one is the
 * looser of the pair — it catches a `](url)` with no `[label]` in front of it, which a reader's
 * markdown parser would never pair up.
 */
export function linkCandidates(text: string): { at: number; raw: string }[] {
  if (text === "") return [];
  const candidates: { at: number; raw: string }[] = linkMatches(text).map((m) => ({ at: m.at, raw: m.raw }));
  for (const m of [...text.matchAll(MARKDOWN_TARGET)]) {
    const target = m[1];
    if (target !== undefined) candidates.push({ at: m.index + 2, raw: target });
  }
  return candidates.sort((a, b) => a.at - b.at);
}

/**
 * The matches, each domain once, in the order they first appear (iOS `offPlatformLinks(in:)`'s
 * `seen` filter). The author's note and a reader's text share it, so the two cannot drift apart.
 */
export function uniqueByDomain(matches: readonly (OffPlatformMatch | null)[]): OffPlatformMatch[] {
  const seen = new Set<string>();
  return matches.flatMap((match) => {
    if (!match || seen.has(match.domain)) return [];
    seen.add(match.domain);
    return [match];
  });
}

/**
 * The flagged links in free text (a description, a bio, a chat message), once per domain, in text
 * order. Covers bare URLs and `[label](url)` targets, custom schemes included
 * (iOS `offPlatformLinks(in:)`).
 */
export function offPlatformLinks(text: string, links: OffPlatformLinks): OffPlatformMatch[] {
  return uniqueByDomain(linkCandidates(text).map((candidate) => offPlatformLink(candidate.raw, links)));
}

/** A markdown link: the label a reader sees, and the target it really goes to. */
const MARKDOWN_LINK_PARTS = /\[([^\]]*)\]\(([^)\s]+)\)/g;

/**
 * One piece of free text that stands for a link: where it sits in the source, the text a reader
 * sees, and the address it claims to go to (iOS `attributedDescription`'s
 * `markdownLinkParseRegex` plus `detectLinks`).
 *
 * A reader turns these into segments and an author into rows, so both read one text the same way.
 */
export type TextSpan = {
  at: number;
  end: number;
  /** What a reader sees: a markdown link's label, or the URL exactly as it is written. */
  text: string;
  /** Where it claims to go: a markdown link's target, or the URL exactly as it is written. */
  target: string;
  /** `[label](target)`, rather than a URL sitting on its own in the text. */
  markdown: boolean;
};

/**
 * The link-shaped pieces of `source`, in text order, with overlaps resolved the way a reader walks
 * them: a span that starts inside one already taken is dropped.
 */
export function textSpans(source: string): TextSpan[] {
  if (source === "") return [];

  const all: TextSpan[] = [
    ...[...source.matchAll(MARKDOWN_LINK_PARTS)].flatMap<TextSpan>((m) => {
      const [whole, label, target] = m;
      return label === undefined || target === undefined
        ? []
        : [{ at: m.index, end: m.index + whole.length, text: label, target, markdown: true }];
    }),
    ...linkMatches(source).map<TextSpan>((m) => ({
      at: m.at,
      end: m.end,
      text: m.raw,
      target: m.raw,
      markdown: false,
    })),
  ].sort((a, b) => a.at - b.at);

  const spans: TextSpan[] = [];
  let cursor = 0;
  for (const span of all) {
    if (span.at < cursor) continue;
    spans.push(span);
    cursor = span.end;
  }
  return spans;
}

/** The kind of link, listed under "In your text" in the author's Details sheet. */
export function categoryLabel(category: OffPlatformCategory): string {
  switch (category) {
    case "CHAT":
      return "Outside chat";
    case "TICKETING":
      return "Outside tickets";
    case "HIDDEN":
      return "Hidden link";
  }
}

/** The warning sheet's line under the domain. */
export function categorySubtitle(category: OffPlatformCategory): string {
  switch (category) {
    case "CHAT":
      return "It opens an outside chat or group that isn't part of Togeda.";
    case "TICKETING":
      return "It opens an outside ticketing or event page that isn't part of Togeda.";
    case "HIDDEN":
      return "This link hides where it really goes. It may lead to an outside chat or ticketing page.";
  }
}

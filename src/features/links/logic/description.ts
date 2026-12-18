// Free text (a description, a bio) as the pieces a reader sees: plain text, links, and the flagged
// links the guard intercepts. iOS `styledOffPlatformText` (`OffPlatformLinkDetection.swift:100-113`),
// which renders the markdown and then marks every flagged link run.
//
// Pure, and the off-platform rules come in as an argument, so the list never has to reach the browser:
// the server turns the text into segments and the browser only draws and guards them.
import type { OffPlatformLinks } from "~/lib/api/types";
import {
  OFF_PLATFORM_SIGN,
  type OffPlatformCategory,
  linkMatches,
  offPlatformLink,
} from "./off-platform";

export type TextSegment =
  | { kind: "text"; text: string }
  | { kind: "link"; text: string; href: string }
  | {
      kind: "flagged";
      text: string;
      href: string;
      /** The ⚠︎ goes before this one. False when it continues the flagged link before it, which
       * reads as one link and shares one sign (iOS `continuesPrevious`). */
      sign: boolean;
      category: OffPlatformCategory;
      domain: string;
    };

/** A markdown link: the label a reader sees, and the target it really goes to. */
const MARKDOWN_LINK = /\[([^\]]*)\]\(([^)\s]+)\)/g;

/** `scheme:` at the start. */
const HAS_SCHEME = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

/**
 * An unflagged link's address, or null when it must not become one. iOS lets the markdown parser
 * build whatever URL it likes; a browser would follow a `javascript:` or `data:` target, so only
 * the three schemes a reader can expect are allowed through, and a scheme-less target becomes https
 * rather than a path on this site.
 */
function safeHref(target: string): string | null {
  let url: URL;
  try {
    url = new URL(HAS_SCHEME.test(target) ? target : `https://${target}`);
  } catch {
    return null;
  }
  return ["http:", "https:", "mailto:"].includes(url.protocol) ? url.href : null;
}

type Span = { at: number; end: number } & ({ label: string; target: string } | { raw: string });

/**
 * The text's pieces, in order. Markdown links collapse to their label and are judged by their
 * target; a bare URL becomes a link only when it is flagged, as iOS renders it — markdown does not
 * autolink, and `styledOffPlatformText` links a bare URL only to catch a flagged one.
 */
export function describeText(source: string, links: OffPlatformLinks): TextSegment[] {
  if (source === "") return [];

  const spans: Span[] = [
    ...[...source.matchAll(MARKDOWN_LINK)].flatMap<Span>((m) => {
      const [whole, label, target] = m;
      return label === undefined || target === undefined
        ? []
        : [{ at: m.index, end: m.index + whole.length, label, target }];
    }),
    ...linkMatches(source).map<Span>((m) => ({ at: m.at, end: m.end, raw: m.raw })),
  ].sort((a, b) => a.at - b.at);

  const segments: TextSegment[] = [];
  /** Where the last flagged link ended, so a flagged link that touches it shares its sign. */
  let flaggedEnd: number | null = null;
  let cursor = 0;

  const pushText = (text: string) => {
    if (text !== "") segments.push({ kind: "text", text });
  };

  for (const span of spans) {
    if (span.at < cursor) continue;
    pushText(source.slice(cursor, span.at));
    cursor = span.end;

    const target = "target" in span ? span.target : span.raw;
    const text = "label" in span ? span.label : span.raw;
    const match = offPlatformLink(target, links);

    if (match) {
      segments.push({
        kind: "flagged",
        text,
        href: match.url,
        sign: flaggedEnd !== span.at,
        category: match.category,
        domain: match.domain,
      });
      flaggedEnd = span.end;
      continue;
    }
    flaggedEnd = null;
    // A bare URL that isn't flagged stays plain text, as it does on iOS.
    const href = "label" in span ? safeHref(target) : null;
    if (href === null) pushText(text);
    else segments.push({ kind: "link", text, href });
  }

  pushText(source.slice(cursor));
  return segments;
}

/** What a reader reads, signs included — iOS's `String(styled.characters)`. */
export function segmentsText(segments: readonly TextSegment[]): string {
  return segments.map((s) => (s.kind === "flagged" && s.sign ? OFF_PLATFORM_SIGN + s.text : s.text)).join("");
}

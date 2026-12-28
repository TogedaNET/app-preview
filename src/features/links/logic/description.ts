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
  offPlatformLink,
  textSpans,
} from "./off-platform";

/** Where a piece sits in the source. A link carries it so an author's editor can rewrite that
 * exact span and nothing else (ticket 5.3); a reader ignores it. */
type Span = { at: number; end: number };

export type TextSegment =
  | { kind: "text"; text: string }
  | ({ kind: "link"; text: string; href: string } & Span)
  | ({
      kind: "flagged";
      text: string;
      href: string;
      /** The ⚠︎ goes before this one. False when it continues the flagged link before it, which
       * reads as one link and shares one sign (iOS `continuesPrevious`). */
      sign: boolean;
      category: OffPlatformCategory;
      domain: string;
    } & Span);

/** `scheme:` at the start. */
const HAS_SCHEME = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

/**
 * An unflagged link's address, or null when it must not become one. iOS lets the markdown parser
 * build whatever URL it likes; a browser would follow a `javascript:` or `data:` target, so only
 * the three schemes a reader can expect are allowed through, and a scheme-less target becomes https
 * rather than a path on this site.
 */
export function safeHref(target: string): string | null {
  let url: URL;
  try {
    url = new URL(HAS_SCHEME.test(target) ? target : `https://${target}`);
  } catch {
    return null;
  }
  return ["http:", "https:", "mailto:"].includes(url.protocol) ? url.href : null;
}

/**
 * The text's pieces, in order. Markdown links collapse to their label and are judged by their
 * target; a bare URL becomes a link only when it is flagged, as iOS renders it — markdown does not
 * autolink, and `styledOffPlatformText` links a bare URL only to catch a flagged one.
 */
export function describeText(source: string, links: OffPlatformLinks): TextSegment[] {
  if (source === "") return [];

  const segments: TextSegment[] = [];
  /** Where the last flagged link ended, so a flagged link that touches it shares its sign. */
  let flaggedEnd: number | null = null;
  let cursor = 0;

  const pushText = (text: string) => {
    if (text !== "") segments.push({ kind: "text", text });
  };

  for (const span of textSpans(source)) {
    pushText(source.slice(cursor, span.at));
    cursor = span.end;

    const { at, end, text, target } = span;
    const match = offPlatformLink(target, links);

    if (match) {
      segments.push({
        kind: "flagged",
        text,
        href: match.url,
        sign: flaggedEnd !== at,
        category: match.category,
        domain: match.domain,
        at,
        end,
      });
      flaggedEnd = end;
      continue;
    }
    flaggedEnd = null;
    // A bare URL that isn't flagged stays plain text, as it does on iOS.
    const href = span.markdown ? safeHref(target) : null;
    if (href === null) pushText(text);
    else segments.push({ kind: "link", text, href, at, end });
  }

  pushText(source.slice(cursor));
  return segments;
}

/** What a reader reads, signs included — iOS's `String(styled.characters)`. */
export function segmentsText(segments: readonly TextSegment[]): string {
  return segments.map((s) => (s.kind === "flagged" && s.sign ? OFF_PLATFORM_SIGN + s.text : s.text)).join("");
}

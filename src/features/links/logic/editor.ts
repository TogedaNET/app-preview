// Writing links into free text: what the author's description editor shows, and how a rename
// rewrites the source (ticket 5.3). The reading half is `description.ts`.
//
// iOS keeps the editor's text as an *attributed* string — a named link shows only its label and
// hides the URL in an attribute that rides along with every edit — and serialises it back to
// markdown on each change (`LinkTextEditor.swift`, `LinkDetection.swift`'s
// `attributedDescription` / `serializeDescription`). A browser has no attributed text, so here the
// editor's text **is** the markdown source and these functions read and rewrite it. The round trip
// is therefore exact by construction: what the author typed is what a reader parses.
//
// Pure: the off-platform verdict comes in as `lookup`, because the rules stay on the server and the
// browser asks `/api/links/off-platform` for them.
import { safeHref } from "./description";
import {
  type OffPlatformCategory,
  type OffPlatformMatch,
  linkMatches,
  textSpans,
  uniqueByDomain,
} from "./off-platform";

/** What the editor knows about one link, and the server's verdict on it where there is one. */
export type EditorLink = {
  /** Where the link sits in the source, so a rename can rewrite that span and nothing else. */
  at: number;
  end: number;
  /** The name a reader sees: a markdown link's label, or the URL as it is written. */
  label: string;
  /** The address as it is written in the source, before normalising. */
  target: string;
  /** Where it really goes, or `null` when no browser may follow it. */
  href: string | null;
  /** `[label](url)` the author named, rather than a URL typed into the text (iOS `.linkNamed`). */
  named: boolean;
  /** It leads off Togeda. `null` while the check has not answered for this link yet. */
  match: OffPlatformMatch | null;
  /** A reader gets a link here. False for a bare URL that is not flagged, which a reader reads as
   * plain text — iOS's reader does the same, while iOS's *editor* paints it like a link. */
  rendersAsLink: boolean;
};

/** The verdict for one written link, as `useOffPlatformCheck` answers it. */
export type OffPlatformLookup = (target: string) => OffPlatformMatch | null;

/** iOS caps a link's name at 60 characters (`LinkLabelSheet.swift:65-69`). */
export const MAX_LINK_LABEL = 60;

/**
 * The label with what would break `[label]` taken out, then trimmed — iOS `markdownLink`
 * (`LinkDetection.swift:116-122`) and `rename` (`:240-243`).
 */
export function sanitiseLabel(label: string): string {
  return label.replaceAll("[", "").replaceAll("]", "").trim();
}

/**
 * `[label](url)`, with the label sanitised and the target written so a reader's parser gets it back.
 *
 * iOS writes the target as it is. The web escapes `)`, because `describeText`'s target pattern stops
 * at the first one: `[x](https://example.com/a(b)c)` would reach a reader as a link to
 * `https://example.com/a(b` with `c)` left behind as text. Spaces are already `%20` by the time a
 * URL has been normalised.
 */
export function markdownLink(label: string, url: string): string {
  return `[${sanitiseLabel(label)}](${url.replaceAll(")", "%29")})`;
}

/** The host without a leading `www.`, or the whole address when it has no host — iOS
 * `suggestedLabel(for:)` (`LinkDetection.swift:109-113`). */
export function suggestedLabel(url: string): string {
  let host: string;
  try {
    host = new URL(url).hostname;
  } catch {
    return url;
  }
  if (host === "") return url;
  return host.startsWith("www.") ? host.slice(4) : host;
}

/** `scheme://`, lowercased, for comparing a written target with its own label. */
const SCHEMES = ["http://", "https://"];

/**
 * Whether `label` is a URL the author typed rather than a name they gave the link — iOS `isBareLink`
 * (`LinkDetection.swift:202-207`). Such a link keeps following its text.
 *
 * iOS asks whether its URL detector resolves the label to exactly this target, which holds because
 * `NSDataDetector` prefixes a scheme-less URL with `http://`, and that is what iOS then wrote. The
 * web's own normalisation says `https://`, so comparing resolved URLs would call every link iOS
 * wrote a *named* one. The rule is the same either way, stated without a detector's default: the
 * label is one whole link, and the target is that label with at most a scheme in front of it.
 */
export function isBareLink(label: string, target: string): boolean {
  const matches = linkMatches(label);
  const only = matches[0];
  if (matches.length !== 1 || only?.at !== 0 || only.end !== label.length) return false;
  if (target === label) return true;
  const lower = target.toLowerCase();
  return SCHEMES.some((scheme) => lower.startsWith(scheme) && target.slice(scheme.length) === label);
}

/** Every `[url](url)` in `source` collapsed back to the plain URL it shows. */
const MARKDOWN_LINK_PARTS = /\[([^\]]*)\]\(([^)\s]+)\)/g;

/**
 * The source as the editor shows it: a link the author **typed** becomes plain text again, while a
 * link they **named** keeps its markdown.
 *
 * This is how iOS's "bare links follow their text" (`LinkTextEditorTests.swift:5-6`, commit
 * `06e650f`) survives without an attributed string. iOS carries a `.linkNamed` attribute through
 * every edit, so it still knows a typed link after its text changes; a plain source string cannot,
 * and once the label no longer matches the target nothing could tell an edited typed link from a
 * named one — the link would quietly lie about where it goes. Unwrapping removes the question:
 * a typed link is text, so it follows its text exactly as iOS's does.
 *
 * A reader sees the same words either way; only the scheme the link resolves to changes, from the
 * `http://` iOS wrote to the `https://` the web normalises to.
 *
 * Call it once, when the field is seeded, and use the result as the form's unchanged-text baseline.
 */
export function unwrapTypedLinks(source: string): string {
  return source.replace(MARKDOWN_LINK_PARTS, (whole, label: string, target: string) =>
    isBareLink(label, target) ? label : whole,
  );
}

/**
 * Every link in `source`, in text order, as the editor lists them — iOS `attributedDescription`,
 * which decides the same things (which spans are links, what each shows, where it goes, named or
 * typed) while building an attributed string instead.
 *
 * `lookup` is the off-platform verdict; pass one that always answers `null` and nothing is flagged,
 * which is what the editor shows before the check has answered.
 */
export function editorLinks(source: string, lookup: OffPlatformLookup = () => null): EditorLink[] {
  return textSpans(source).map(({ at, end, text, target, markdown }) => {
    const match = lookup(target);
    const href = match ? match.url : safeHref(target);
    return {
      at,
      end,
      label: text,
      target,
      href,
      named: markdown && !isBareLink(text, target),
      match,
      // Exactly `describeText`'s rule: a flagged link is always a link, whatever its scheme — that
      // is how an app link such as `tg://join` reaches its warning sheet. Otherwise a markdown link
      // needs an address a browser may follow, and a bare URL is not a link to a reader at all.
      rendersAsLink: match !== null || (markdown && safeHref(target) !== null),
    };
  });
}

/**
 * `source` with `link` renamed to `label`, or `null` when the result would not fit `maxLength`.
 *
 * A link the author typed becomes `[label](url)` — iOS's rename does the same, writing the link's
 * own URL into a target that was not there before (`LinkTextEditor.swift:233-255`). A named link
 * keeps its target: only the label moves.
 *
 * iOS lets a rename push the text past its own limit, because `rename` writes into the text storage
 * directly and never consults `shouldChangeTextIn`. The web refuses instead, so the field can never
 * hand its form a value that form will reject.
 */
export function renameLink(
  source: string,
  link: Pick<EditorLink, "at" | "end" | "href" | "target">,
  label: string,
  maxLength: number,
): string | null {
  const sanitised = sanitiseLabel(label);
  if (sanitised === "") return null;
  const written = markdownLink(sanitised, link.href ?? link.target);
  const next = source.slice(0, link.at) + written + source.slice(link.end);
  return next.length > maxLength ? null : next;
}

/**
 * The note under the field: iOS `OffPlatformLinkNote.message`
 * (`OffPlatformLinkNote.swift:46-52`), verbatim, `**bold**` runs included.
 */
export function offPlatformNoteText(matches: readonly OffPlatformMatch[]): string | null {
  const first = matches[0];
  if (first === undefined) return null;
  if (matches.length === 1) {
    return `**${first.domain}** goes off Togeda. People will see a warning before it opens.`;
  }
  const domains = matches.map((match) => match.domain).join(", ");
  return `**${matches.length} links** go off Togeda: ${domains}. People will see a warning before they open.`;
}

/** The icon beside a flagged link in the author's Details sheet — iOS
 * `OffPlatformLinkCategory.icon` (`OffPlatformLinkDetection.swift:137-143`). */
export function categoryIcon(category: OffPlatformCategory): "chat-bubble-left-right" | "ticket" | "eye-slash" {
  switch (category) {
    case "CHAT":
      return "chat-bubble-left-right";
    case "TICKETING":
      return "ticket";
    case "HIDDEN":
      return "eye-slash";
  }
}

export { uniqueByDomain };

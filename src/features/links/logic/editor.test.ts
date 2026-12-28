// Ported from iOS `UnitTests/LinkTextEditorTests.swift` and the editor case of
// `OffPlatformLinkStylingTests.swift`, plus the cases this spec's own rules need.
//
// iOS drives a real `UITextView` and asserts on `serializeDescription`'s output. The web's editor
// text *is* the markdown source, so the same behaviour is asserted on the source itself: what the
// rows say, and what an edit leaves behind.
import { describe, expect, it } from "vitest";
import { BUNDLED_OFF_PLATFORM_LINKS as LINKS } from "~/lib/config/off-platform-links";
import { describeText } from "./description";
import {
  editorLinks,
  isBareLink,
  markdownLink,
  offPlatformNoteText,
  renameLink,
  sanitiseLabel,
  suggestedLabel,
  unwrapTypedLinks,
} from "./editor";
import { offPlatformLink, offPlatformLinks } from "./off-platform";

/** What `useOffPlatformCheck` hands the editor once the route has answered. */
const lookup = (target: string) => offPlatformLink(target, LINKS);
const links = (source: string) => editorLinks(source, lookup);
const LIMIT = 5000;

describe("LinkTextEditorTests", () => {
  // iOS's club-event case: once a URL touches the word before it, "https://" must not keep the old
  // link, which used to save two links side by side.
  //
  // iOS serialises this to
  //   `убhttps://[www.instagram.com/direct/inbox/](http://www.instagram.com/direct/inbox/) x`
  // — `https://` orphaned as plain text — because NSDataDetector drops the scheme once the URL is
  // glued to a word. The web's scan keeps the whole URL as the link, so nothing is orphaned. Either
  // way the assertion that matters holds: one link, and it goes where its text says.
  it("leaves one link when a link is glued to the word before it", () => {
    const glued = "убhttps://www.instagram.com/direct/inbox/ x";
    const rows = links(glued);

    expect(rows).toHaveLength(1);
    expect(rows[0]?.at).toBe(2);
    expect(rows[0]?.end).toBe(41);
    expect(rows[0]?.label).toBe("https://www.instagram.com/direct/inbox/");
    expect(rows[0]?.href).toBe("https://www.instagram.com/direct/inbox/");
    expect(glued.slice(rows[0]?.at, rows[0]?.end)).toBe("https://www.instagram.com/direct/inbox/");
  });

  // A saved link whose text is just its URL is still a typed link when reopened, not a renamed one.
  it("does not treat a reopened scheme-less link as renamed", () => {
    const source = "[t.me/abc](http://t.me/abc) and [My group](https://t.me/x)";
    const rows = links(source);

    expect(rows[0]?.named).toBe(false);
    expect(rows[1]?.label).toBe("My group");
    expect(rows[1]?.named).toBe(true);

    // The web's answer to iOS's `.linkNamed` attribute: a typed link goes back to being text.
    expect(unwrapTypedLinks(source)).toBe("t.me/abc and [My group](https://t.me/x)");
  });

  // iOS's multi-ticketing case: typing onto a reopened link updates where it goes.
  it("updates where a reopened typed link goes when it is typed onto", () => {
    const stored = "[www.instagram.com/](http://www.instagram.com/) x";
    const seeded = unwrapTypedLinks(stored);
    expect(seeded).toBe("www.instagram.com/ x");

    const typed = seeded.replace("www.instagram.com/", "www.instagram.com/direct/inbox/");
    const rows = links(typed);

    expect(rows).toHaveLength(1);
    expect(rows[0]?.label).toBe("www.instagram.com/direct/inbox/");
    expect(rows[0]?.href).toBe("https://www.instagram.com/direct/inbox/");
  });

  it("keeps a renamed link's URL", () => {
    const source = "Join [My group](https://t.me/x) now";
    expect(unwrapTypedLinks(source)).toBe(source);

    const rows = links(`${source}!`);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.label).toBe("My group");
    expect(rows[0]?.href).toBe("https://t.me/x");
    expect(rows[0]?.named).toBe(true);
  });
});

describe("the editor marks only flagged links (OffPlatformLinkStylingTests)", () => {
  it("flags an off-platform link and leaves an ordinary one alone", () => {
    const rows = links("[Group](https://t.me/x) and [Site](https://togeda.net)");

    expect(rows[0]?.match?.domain).toBe("t.me");
    expect(rows[0]?.match?.category).toBe("CHAT");
    expect(rows[1]?.match).toBeNull();
  });

  it("flags nothing before the check has answered", () => {
    const rows = editorLinks("[Group](https://t.me/x)");
    expect(rows[0]?.match).toBeNull();
    expect(rows[0]?.href).toBe("https://t.me/x");
  });
});

describe("isBareLink (LinkDetection.isBareLink)", () => {
  it("reads a label that is its own target as typed", () => {
    expect(isBareLink("t.me/abc", "t.me/abc")).toBe(true);
    expect(isBareLink("t.me/abc", "http://t.me/abc")).toBe(true);
    expect(isBareLink("t.me/abc", "https://t.me/abc")).toBe(true);
    expect(isBareLink("t.me/abc", "HTTPS://t.me/abc")).toBe(true);
    expect(isBareLink("https://t.me/abc", "https://t.me/abc")).toBe(true);
  });

  it("reads a name the author gave as named", () => {
    expect(isBareLink("My group", "https://t.me/x")).toBe(false);
    // The club-event description's first half: not a link at all, so not a typed one.
    expect(isBareLink("https://", "https://www.instagram.com/direct/inbox/")).toBe(false);
    expect(isBareLink("", "https://t.me/x")).toBe(false);
  });

  it("reads a label that is a link plus other text as named", () => {
    expect(isBareLink("see t.me/abc", "https://t.me/abc")).toBe(false);
    expect(isBareLink("t.me/abc now", "https://t.me/abc")).toBe(false);
    expect(isBareLink("t.me/a t.me/b", "https://t.me/a")).toBe(false);
  });

  it("reads a label pointing somewhere else as named", () => {
    expect(isBareLink("t.me/abc", "https://t.me/other")).toBe(false);
    expect(isBareLink("t.me/abc", "https://togeda.net")).toBe(false);
  });
});

describe("unwrapTypedLinks", () => {
  it("leaves text with no markdown alone", () => {
    expect(unwrapTypedLinks("Join us at t.me/abc")).toBe("Join us at t.me/abc");
    expect(unwrapTypedLinks("")).toBe("");
  });

  it("unwraps every typed link and keeps every named one", () => {
    expect(unwrapTypedLinks("[t.me/a](http://t.me/a) then [Name](https://t.me/b) then [lu.ma/c](https://lu.ma/c)")).toBe(
      "t.me/a then [Name](https://t.me/b) then lu.ma/c",
    );
  });

  it("leaves the two touching links an old description saved", () => {
    // `[https://](…)` is not a link on its own, so it is a named link and stays as it is.
    const stored =
      "[https://](https://www.instagram.com/direct/inbox/)[www.instagram.com/direct/inbox/](http://www.instagram.com/direct/inbox/)";
    expect(unwrapTypedLinks(stored)).toBe(
      "[https://](https://www.instagram.com/direct/inbox/)www.instagram.com/direct/inbox/",
    );
  });
});

describe("suggestedLabel (LinkDetection.suggestedLabel)", () => {
  it("is the host without www.", () => {
    expect(suggestedLabel("https://www.youtube.com/watch")).toBe("youtube.com");
    expect(suggestedLabel("https://chat.whatsapp.com/AbC")).toBe("chat.whatsapp.com");
    expect(suggestedLabel("https://t.me/abc?start=1")).toBe("t.me");
  });

  it("is the whole address when there is no host", () => {
    expect(suggestedLabel("mailto:hi@togeda.net")).toBe("mailto:hi@togeda.net");
    expect(suggestedLabel("not a url")).toBe("not a url");
  });
});

describe("sanitiseLabel and markdownLink (LinkDetection.markdownLink)", () => {
  it("drops the brackets that would break a label, then trims", () => {
    expect(sanitiseLabel("  [My] group  ")).toBe("My group");
    expect(sanitiseLabel("\n a \n")).toBe("a");
    expect(sanitiseLabel("[]")).toBe("");
  });

  it("writes [label](url)", () => {
    expect(markdownLink("My group", "https://t.me/x")).toBe("[My group](https://t.me/x)");
    expect(markdownLink(" [Tickets] ", "https://lu.ma/x")).toBe("[Tickets](https://lu.ma/x)");
  });

  // Not an iOS rule: the reader's target pattern stops at the first ")", so an unescaped one would
  // reach a reader as a link to "https://example.com/a(b" with "c)" left behind as plain text.
  // `%29` is the same place as ")" in a path (RFC 3986 §2.2: it is not a delimiter there), so the
  // link still goes where it was written to go.
  it("escapes a closing bracket in the address, so a reader gets the whole of it", () => {
    const written = markdownLink("Map", "https://example.com/a(b)c");
    expect(written).toBe("[Map](https://example.com/a(b%29c)");
    expect(describeText(written, LINKS)).toEqual([
      { kind: "link", text: "Map", href: "https://example.com/a(b%29c", at: 0, end: written.length },
    ]);

    // Without the escape the reader loses the tail, which is the hole this closes.
    expect(describeText("[Map](https://example.com/a(b)c)", LINKS)).toEqual([
      { kind: "link", text: "Map", href: "https://example.com/a(b", at: 0, end: 30 },
      { kind: "text", text: "c)" },
    ]);
  });
});

describe("renameLink", () => {
  const rename = (source: string, index: number, label: string, limit = LIMIT) => {
    const row = links(source)[index];
    if (!row) throw new Error("no such link");
    return renameLink(source, row, label, limit);
  };

  it("wraps a typed link, keeping the text around it", () => {
    expect(rename("Join us: t.me/abc today", 0, "My group")).toBe(
      "Join us: [My group](https://t.me/abc) today",
    );
  });

  it("keeps a named link's target and changes only its label", () => {
    expect(rename("Join [Old](https://t.me/x) now", 0, "New")).toBe("Join [New](https://t.me/x) now");
  });

  it("renames the right one when there are several", () => {
    const source = "a t.me/one b [Two](https://lu.ma/x) c";
    expect(rename(source, 1, "Tickets")).toBe("a t.me/one b [Tickets](https://lu.ma/x) c");
  });

  it("writes the normalised address, so a scheme-less link keeps working", () => {
    expect(rename("lu.ma/x", 0, "Tickets")).toBe("[Tickets](https://lu.ma/x)");
  });

  it("refuses an empty name", () => {
    expect(rename("t.me/abc", 0, "   ")).toBeNull();
    expect(rename("t.me/abc", 0, "[]")).toBeNull();
  });

  it("refuses a rename that would not fit the limit", () => {
    const source = "t.me/abc";
    expect(rename(source, 0, "A name", 40)).toBe("[A name](https://t.me/abc)");
    expect(rename(source, 0, "A rather longer name than that", 40)).toBeNull();
  });
});

describe("offPlatformNoteText (OffPlatformLinkNote.message)", () => {
  const note = (text: string) => offPlatformNoteText(offPlatformLinks(text, LINKS));

  it("says nothing when no link is flagged", () => {
    expect(note("Meet at https://maps.google.com/?q=Sofia")).toBeNull();
    expect(note("")).toBeNull();
  });

  it("names the one domain", () => {
    expect(note("Join us: https://chat.whatsapp.com/AbC")).toBe(
      "**chat.whatsapp.com** goes off Togeda. People will see a warning before it opens.",
    );
  });

  it("counts and lists several, each domain once and in text order", () => {
    expect(note("Chat https://chat.whatsapp.com/a, tickets [here](lu.ma/x), more at t.me/b and t.me/c")).toBe(
      "**3 links** go off Togeda: chat.whatsapp.com, lu.ma, t.me. People will see a warning before they open.",
    );
  });
});

describe("what the author is shown is what a reader gets", () => {
  const CORPUS = [
    "",
    "No links at all.",
    "Join us: https://chat.whatsapp.com/AbC",
    "t.me/abc",
    "see https://google.com here",
    "[My group](https://t.me/x)",
    "[t.me/abc](http://t.me/abc)",
    "[Site](https://togeda.net) and [Group](tg://join?invite=AbC)",
    "a t.me/one b [Two](https://lu.ma/x) c",
    "уб https://www.instagram.com/direct/inbox/ x",
    "убhttps://www.instagram.com/direct/inbox/ x",
    "[https://](https://www.instagram.com/direct/inbox/)[www.instagram.com/direct/inbox/](http://www.instagram.com/direct/inbox/)",
    "[Nope](javascript:alert(1))",
    "garbage ][)( ((] [x]() ()[]",
    "Line one\n\nLine two with [Site](https://togeda.net)",
  ];

  /** The links a reader really gets, from the shipped reader. */
  const readerLinks = (source: string) =>
    describeText(source, LINKS).flatMap((segment) =>
      segment.kind === "text" ? [] : [{ at: segment.at, end: segment.end, text: segment.text, href: segment.href }],
    );

  it("lists the same links, in the same order, going to the same places", () => {
    for (const source of CORPUS) {
      const shown = links(source)
        .filter((row) => row.rendersAsLink)
        .map((row) => ({ at: row.at, end: row.end, text: row.label, href: row.href }));
      expect(shown, source).toEqual(readerLinks(source));
    }
  });

  it("agrees on which links are flagged", () => {
    for (const source of CORPUS) {
      const shown = links(source)
        .filter((row) => row.match !== null)
        .map((row) => row.match?.domain);
      const read = describeText(source, LINKS).flatMap((segment) =>
        segment.kind === "flagged" ? [segment.domain] : [],
      );
      expect(shown, source).toEqual(read);
    }
  });

  it("round-trips a rename: only the renamed link changes", () => {
    for (const source of CORPUS) {
      for (const [index, row] of links(source).entries()) {
        const renamed = renameLink(source, row, "A name", LIMIT);
        if (renamed === null) continue;
        const where = `${JSON.stringify(source)} [${index}]`;
        const before = readerLinks(source);
        const after = readerLinks(renamed);

        // The renamed span starts where it did, so a reader finds it there — unless its address is
        // one no browser may follow, in which case it was never a link and still is not.
        const found = after.find((link) => link.at === row.at);
        if (row.href === null) {
          expect(found, where).toBeUndefined();
        } else {
          expect(found?.text, where).toBe("A name");
          expect(found?.href, where).toBe(row.href);
        }

        // Nothing before it moved, and nothing after it changed but its offsets.
        const identity = (list: typeof before) => list.map((link) => `${link.text}\u0000${link.href}`);
        expect(identity(before.filter((l) => l.at < row.at)), where).toEqual(
          identity(after.filter((l) => l.at < row.at)),
        );
        expect(identity(before.filter((l) => l.at >= row.end)), where).toEqual(
          identity(after.filter((l) => l.at > row.at)),
        );
      }
    }
  });

  it("tells the author when a reader will get plain text instead of a link", () => {
    // A bare URL nobody flags: iOS's editor paints it like a link, a reader reads it as text.
    const plain = links("see https://google.com here");
    expect(plain[0]?.rendersAsLink).toBe(false);
    expect(plain[0]?.match).toBeNull();

    // Naming it makes it a real link for readers.
    const named = renameLink("see https://google.com here", plain[0] ?? { at: 0, end: 0, href: null, target: "" }, "Google", LIMIT);
    expect(named).toBe("see [Google](https://google.com/) here");
    expect(links(named ?? "")[0]?.rendersAsLink).toBe(true);

    // A target no browser may follow is a link to nobody.
    const refused = links("[Nope](javascript:alert(1))");
    expect(refused[0]?.rendersAsLink).toBe(false);
    expect(refused[0]?.href).toBeNull();
  });
});

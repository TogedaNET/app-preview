// The styling half of iOS `UnitTests/OffPlatformLinkStylingTests.swift` (`styledOffPlatformText`),
// plus the cases a browser adds: a target no browser may follow.
import { describe, expect, it } from "vitest";
import { BUNDLED_OFF_PLATFORM_LINKS as LINKS } from "~/lib/config/off-platform-links";
import { describeText, segmentsText } from "./description";

const SIGN = "⚠︎ ";
const segments = (text: string) => describeText(text, LINKS);
const text = (source: string) => segmentsText(segments(source));
const hrefs = (source: string) => segments(source).flatMap((s) => (s.kind === "text" ? [] : [s.href]));

describe("describeText (styledOffPlatformText)", () => {
  it("marks only the flagged links", () => {
    const source = "[Join](https://t.me/x) and [Site](https://togeda.net)\nbare t.me/abc and google.com";
    expect(text(source)).toBe(`${SIGN}Join and Site\nbare ${SIGN}t.me/abc and google.com`);

    const flagged = segments(source).filter((s) => s.kind === "flagged");
    expect(flagged.map((s) => s.text)).toEqual(["Join", "t.me/abc"]);
    expect(flagged.every((s) => s.sign)).toBe(true);

    // The unflagged markdown link keeps its link; the unflagged bare URL stays plain text.
    expect(hrefs(source)).toContain("https://togeda.net/");
    expect(hrefs(source).some((href) => href.includes("google.com"))).toBe(false);
  });

  it("gives two touching flagged links one sign", () => {
    const source =
      "ббйбууб[https://](https://www.instagram.com/direct/inbox/)[www.instagram.com/direct/inbox/](http://www.instagram.com/direct/inbox/) биби";
    expect(text(source)).toBe(`ббйбууб${SIGN}https://www.instagram.com/direct/inbox/ биби`);
    expect(segments(source).filter((s) => s.kind === "flagged").map((s) => s.sign)).toEqual([true, false]);
  });

  it("leaves text without a flagged link unmarked", () => {
    const source = "Line one\n\nLine two with [Site](https://togeda.net)";
    expect(text(source)).toBe("Line one\n\nLine two with Site");
    expect(segments(source).some((s) => s.kind === "flagged")).toBe(false);
  });

  it("keeps every character of plain text, newlines included", () => {
    expect(text("  Line one\n\n  Line two.  ")).toBe("  Line one\n\n  Line two.  ");
    expect(segments("")).toEqual([]);
  });

  it("keeps punctuation after a flagged link out of the link", () => {
    const source = "Chat t.me/abc, then come.";
    expect(text(source)).toBe(`Chat ${SIGN}t.me/abc, then come.`);
    expect(segments(source).filter((s) => s.kind === "flagged").map((s) => s.text)).toEqual(["t.me/abc"]);
  });

  it("carries the category and the domain of every flagged link", () => {
    const flagged = segments("Tickets [here](lu.ma/x) and chat [there](tg://join?invite=a)").filter(
      (s) => s.kind === "flagged",
    );
    expect(flagged.map((s) => [s.domain, s.category])).toEqual([
      ["lu.ma", "TICKETING"],
      ["Telegram app", "CHAT"],
    ]);
  });

  it("never makes a link a browser must not follow (not an iOS case)", () => {
    expect(hrefs("[Click](javascript:alert(1))")).toEqual([]);
    expect(hrefs("[Click](data:text/html;base64,x)")).toEqual([]);
    expect(text("[Click](data:text/html;base64,x)")).toBe("Click");
    // A scheme-less target becomes https, never a path on this site.
    expect(hrefs("[Site](togeda.net/about)")).toEqual(["https://togeda.net/about"]);
    expect(hrefs("[Mail](mailto:hi@togeda.net)")).toEqual(["mailto:hi@togeda.net"]);
  });
});

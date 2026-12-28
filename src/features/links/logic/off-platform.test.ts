// Ported from iOS `UnitTests/OffPlatformLinkTests.swift`, `OffPlatformLinkRuleTests.swift`,
// `OffPlatformLinkMatrixTests.swift` and the detection half of `OffPlatformLinkStylingTests.swift`,
// case for case. (`OffPlatformLinkStoreTests` is already ported in `lib/config/app-config.test.ts`.)
import { describe, expect, it } from "vitest";
import { BUNDLED_OFF_PLATFORM_LINKS as LINKS } from "~/lib/config/off-platform-links";
import { linkMatches, offPlatformLink, offPlatformLinks } from "./off-platform";

const match = (s: string) => offPlatformLink(s, LINKS);
const category = (s: string) => match(s)?.category;
const domain = (s: string) => match(s)?.domain;
const url = (s: string) => match(s)?.url;
const containsOffPlatformLink = (text: string) => offPlatformLinks(text, LINKS).length > 0;
const domains = (text: string) => offPlatformLinks(text, LINKS).map((m) => m.domain);
const categories = (text: string) => offPlatformLinks(text, LINKS).map((m) => m.category);

describe("offPlatformLink: flagged (OffPlatformLinkTests)", () => {
  it("flags chat invites as CHAT", () => {
    expect(category("https://chat.whatsapp.com/AbCdEf")).toBe("CHAT");
    expect(category("https://wa.me/359888123456")).toBe("CHAT");
    expect(category("https://t.me/+AbCdEf")).toBe("CHAT");
    expect(category("https://ig.me/j/AbCdEf")).toBe("CHAT");
    expect(category("https://www.instagram.com/direct/t/123")).toBe("CHAT");
    expect(category("https://invite.viber.com/?g2=AbC")).toBe("CHAT");
  });

  it("flags ticketing as TICKETING", () => {
    expect(category("https://lu.ma/abc")).toBe("TICKETING");
    expect(category("https://www.eventbrite.co.uk/e/123")).toBe("TICKETING");
  });

  it("flags shorteners and redirects as HIDDEN", () => {
    expect(category("https://bit.ly/3abc")).toBe("HIDDEN");
    expect(category("https://linktr.ee/someone")).toBe("HIDDEN");
    expect(category("https://l.instagram.com/?u=https%3A%2F%2Fexample.com")).toBe("HIDDEN");
  });

  it("normalises a scheme-less link to https", () => {
    expect(url("t.me/somegroup")).toBe("https://t.me/somegroup");
    expect(category("t.me/somegroup")).toBe("CHAT");
  });

  it("ignores case and a trailing dot in the host", () => {
    expect(match("HTTPS://T.ME/abc")).not.toBeNull();
    expect(match("https://t.me./abc")).not.toBeNull();
  });

  it("still catches the userinfo trick", () => {
    expect(match("https://togeda.net@t.me/abc")).not.toBeNull();
  });

  it("flags app schemes as CHAT", () => {
    expect(category("tg://join?invite=AbC")).toBe("CHAT");
    expect(category("whatsapp://send?phone=359888")).toBe("CHAT");
  });
});

describe("offPlatformLink: not flagged (OffPlatformLinkTests)", () => {
  it("leaves look-alike hosts alone", () => {
    expect(match("https://notwa.me/abc")).toBeNull();
    expect(match("https://t.me.example.com/abc")).toBeNull();
  });

  it("leaves Instagram profiles alone", () => {
    expect(match("https://instagram.com/togeda_net")).toBeNull();
    expect(match("https://www.instagram.com/togeda_net/")).toBeNull();
  });

  it("leaves ordinary links alone", () => {
    expect(match("https://google.com")).toBeNull();
    expect(match("https://www.togeda.net/")).toBeNull();
    expect(match("mailto:hi@togeda.net")).toBeNull();
  });
});

describe("offPlatformLinks in free text (OffPlatformLinkTests)", () => {
  it("finds a flagged link in a sentence", () => {
    expect(containsOffPlatformLink("Join us: https://chat.whatsapp.com/AbC")).toBe(true);
    expect(containsOffPlatformLink("Tickets [here](https://lu.ma/abc)")).toBe(true);
    expect(containsOffPlatformLink("Our group [Telegram](tg://join?invite=AbC)")).toBe(true);
    expect(containsOffPlatformLink("Meet at https://maps.google.com/?q=Sofia")).toBe(false);
    expect(containsOffPlatformLink("")).toBe(false);
  });
});

describe("the bundled rules (OffPlatformLinkRuleTests)", () => {
  it("reaches every rule on its domain and on a subdomain", () => {
    for (const rule of LINKS.rules) {
      const path = `${rule.pathPrefixes[0] ?? "/"}x`;
      for (const host of [rule.host, `sub.${rule.host}`]) {
        expect(category(`https://${host}${path}`), `https://${host}${path}`).toBe(rule.category);
      }
    }
  });

  it("keeps path rules to their paths", () => {
    expect(match("https://instagram.com/natgeo")).toBeNull();
    expect(match("https://facebook.com/zuck")).toBeNull();
    expect(match("https://www.facebook.com/somepage/posts/1")).toBeNull();
    expect(match("https://discord.com/channels/1/2")).toBeNull();
    expect(match("https://discordapp.com/channels/1/2")).toBeNull();
  });

  it("reads Facebook groups as chat and Facebook events as ticketing", () => {
    expect(category("facebook.com/groups/1")).toBe("CHAT");
    expect(category("facebook.com/events/1")).toBe("TICKETING");
  });

  it("names the app behind an app scheme", () => {
    expect(category("whatsapp://send?text=hi")).toBe("CHAT");
    expect(category("tg://join?invite=abc")).toBe("CHAT");
    expect(category("viber://chat")).toBe("CHAT");
    expect(domain("whatsapp://send?text=hi")).toBe("WhatsApp app");
    expect(domain("tg://join?invite=abc")).toBe("Telegram app");
    expect(domain("viber://chat")).toBe("Viber app");
  });

  it("catches scheme-less links", () => {
    expect(url("discord.gg/abc")).toBe("https://discord.gg/abc");
    expect(category("m.me/someone")).toBe("CHAT");
    expect(category("signal.group/#abc")).toBe("CHAT");
    expect(category("eventbrite.co.uk/e/1")).toBe("TICKETING");
  });

  it("shows the domain lowercased, without www or a trailing dot", () => {
    expect(domain("https://www.Chat.WhatsApp.com./AbC")).toBe("chat.whatsapp.com");
    expect(domain("HTTPS://T.ME/abc")).toBe("t.me");
    expect(domain("lu.ma/x")).toBe("lu.ma");
  });

  it("leaves ordinary sites alone", () => {
    expect(match("https://togeda.net")).toBeNull();
    expect(match("togeda.net/in-app/event?id=1")).toBeNull();
    expect(match("https://google.com")).toBeNull();
    expect(match("https://www.youtube.com/watch?v=abc")).toBeNull();
    expect(match("youtube.com")).toBeNull();
  });
});

describe("the URL matrix (OffPlatformLinkMatrixTests)", () => {
  it.each([
    "https://chat.whatsapp.com/abc",
    "wa.me/123",
    "t.me/abc",
    "telegram.me/x",
    "HTTPS://T.ME/abc",
    "https://t.me./abc",
    "https://togeda.net@t.me/abc",
    "tg://resolve?domain=x",
    "whatsapp://send?text=hi",
    "viber://chat",
    "invite.viber.com/x",
    "vb.me/x",
    "https://instagram.com/direct/t/1",
    "https://instagram.com/j/x",
    "ig.me/m/x",
    "discord.gg/x",
    "https://discord.com/invite/x",
    "https://discordapp.com/invite/x",
    "m.me/x",
    "https://signal.group/#x",
    "https://signal.me/#p/x",
    "https://facebook.com/groups/x",
    "https://m.facebook.com/groups/x",
    "https://www.facebook.com/share/g/1AbCdEfGh/",
  ])("warns about the chat row %s", (row) => {
    expect(category(row)).toBe("CHAT");
  });

  it.each([
    "lu.ma/x",
    "luma.com/x",
    "https://www.eventbrite.co.uk/e/1",
    "evbt.me/x",
    "https://facebook.com/events/1",
  ])("warns about the ticketing row %s", (row) => {
    expect(category(row)).toBe("TICKETING");
  });

  it.each([
    "bit.ly/x",
    "t.co/x",
    "tinyurl.com/x",
    "linktr.ee/x",
    "beacons.ai/x",
    "l.instagram.com/?u=x",
    "l.facebook.com/l.php?u=x",
  ])("warns about the hidden-destination row %s", (row) => {
    expect(category(row)).toBe("HIDDEN");
  });

  it("warns about a safe-looking label over a flagged target", () => {
    expect(category("https://t.me/abc")).toBe("CHAT");
    expect(containsOffPlatformLink("[Our website](https://t.me/abc)")).toBe(true);
    expect(containsOffPlatformLink("[https://togeda.net](https://t.me/abc)")).toBe(true);
    expect(containsOffPlatformLink("[Tickets](lu.ma/x)")).toBe(true);
  });

  it("opens scheme-less rows as https", () => {
    expect(url("wa.me/123")).toBe("https://wa.me/123");
    expect(url("l.instagram.com/?u=x")).toBe("https://l.instagram.com/?u=x");
  });

  it.each([
    "https://instagram.com/someuser",
    "https://instagram.com/jessica",
    "https://google.com",
    "https://togeda.net/in-app/event?id=1",
    "mailto:a@b.com",
    "notwa.me/x",
    "t.me.example.com/x",
    "http://t.me@togeda.net/x",
    "https://maps.app.goo.gl/gvagLH7FpdMWDSsu7?g_st=ic",
    "https://www.facebook.com/share/19xCpc8oBW/?mibextid=wwXIfr",
    "https://www.facebook.com/share/p/1AbCdEfGh/",
  ])("opens the ordinary row %s directly", (row) => {
    expect(match(row)).toBeNull();
  });

  it("opens the documented gap directly", () => {
    expect(match("https://snapchat.com/add/x")).toBeNull();
  });

  it("isn't fooled by a port, a query or a fragment", () => {
    expect(category("https://t.me:443/abc")).toBe("CHAT");
    expect(category("http://bit.ly:80/x")).toBe("HIDDEN");
    expect(category("https://t.me/abc?start=1#top")).toBe("CHAT");
    expect(category("https://lu.ma/x#tickets")).toBe("TICKETING");
  });

  it("doesn't flag a flagged host that only appears in a query or fragment", () => {
    expect(match("https://google.com/?q=t.me/abc")).toBeNull();
    expect(match("https://google.com/#t.me/abc")).toBeNull();
  });

  it.each(["", "   ", "::::", "https://", "http:///abc", "%%%"])("takes garbage input (%s)", (row) => {
    expect(match(row)).toBeNull();
  });

  it("finds nothing in empty or garbage text", () => {
    expect(containsOffPlatformLink("")).toBe(false);
    expect(containsOffPlatformLink("   \n\n  ")).toBe(false);
    expect(containsOffPlatformLink("garbage ][)( ((] [x]() ()[]")).toBe(false);
    expect(containsOffPlatformLink("WhatsApp me: +359 888 123 456")).toBe(false);
  });

  it("flags text with several links when any one is flagged", () => {
    expect(containsOffPlatformLink("Map https://maps.apple.com/?q=Sofia, site https://togeda.net and chat t.me/abc")).toBe(true);
    expect(containsOffPlatformLink("[Site](https://togeda.net) and [Group](tg://join?invite=AbC)")).toBe(true);
    expect(containsOffPlatformLink("Map https://maps.apple.com/?q=Sofia and site https://togeda.net, mail me at a@b.com")).toBe(false);
    expect(containsOffPlatformLink("[Site](https://togeda.net) and [Profile](https://instagram.com/someuser)")).toBe(false);
  });
});

describe("finding links in text (OffPlatformLinkStylingTests)", () => {
  it.each([
    ["https://chat.whatsapp.com/AbCdEf", "CHAT"],
    ["t.me/somegroup", "CHAT"],
    ["https://instagram.com/direct/t/1", "CHAT"],
    ["discord.gg/abc", "CHAT"],
    ["m.me/someone", "CHAT"],
    ["signal.group/#abc", "CHAT"],
    ["facebook.com/groups/1", "CHAT"],
    ["facebook.com/events/1", "TICKETING"],
    ["lu.ma/x", "TICKETING"],
    ["eventbrite.co.uk/e/1", "TICKETING"],
    ["bit.ly/x", "HIDDEN"],
    ["[Join](tg://join?invite=abc)", "CHAT"],
  ])("finds the verification row %s in a sentence", (row, expected) => {
    expect(categories(`Come along: ${row} see you there`)).toEqual([expected]);
  });

  it("finds nothing in a sentence with an Instagram profile", () => {
    expect(offPlatformLinks("Come along: https://instagram.com/natgeo see you there", LINKS)).toEqual([]);
  });

  it("catches scheme-less hosts a URL detector would miss", () => {
    const flagged = linkMatches("Server: discord.gg/abc. Group (signal.group/#abc), mail me@discord.gg")
      .flatMap((m) => {
        const found = offPlatformLink(m.raw, LINKS);
        return found ? [found.url] : [];
      });
    expect(flagged).toEqual(["https://discord.gg/abc", "https://signal.group/#abc"]);
  });

  it("lists each domain once, in text order", () => {
    expect(domains("t.me/a https://t.me/b [x](https://t.me/c)")).toEqual(["t.me"]);
    expect(domains("Chat https://chat.whatsapp.com/a, tickets [here](lu.ma/x), more at t.me/b")).toEqual([
      "chat.whatsapp.com",
      "lu.ma",
      "t.me",
    ]);
  });

  it("judges a markdown link by its target", () => {
    expect(domains("[Instagram](https://t.me/x)")).toEqual(["t.me"]);
    expect(offPlatformLinks("[t.me/fake](https://togeda.net)", LINKS)).toEqual([]);
  });

  it("lists no ordinary link", () => {
    expect(offPlatformLinks("togeda.net, https://google.com and youtube.com/watch?v=1", LINKS)).toEqual([]);
  });
});

import "server-only";
import type { OffPlatformLinks } from "~/lib/api/types";

/**
 * The off-platform list built into the web, used until /app/config answers: iOS's bundled list,
 * version 2, rule for rule and in the same order (`Constants/GeneralData.swift`, iOS `e656329`).
 * A rule matches its host and every subdomain; empty `pathPrefixes` flags every path on the host.
 * The first matching rule wins. Change it only together with iOS.
 */
export const BUNDLED_OFF_PLATFORM_LINKS: OffPlatformLinks = {
  version: 2,
  rules: [
    // Instagram - group chat / DM invites only, not profiles
    { host: "ig.me", category: "CHAT", pathPrefixes: [] },
    { host: "instagram.com", category: "CHAT", pathPrefixes: ["/direct/", "/j/"] },
    // WhatsApp
    { host: "whatsapp.com", category: "CHAT", pathPrefixes: [] },
    { host: "wa.me", category: "CHAT", pathPrefixes: [] },
    // Telegram
    { host: "t.me", category: "CHAT", pathPrefixes: [] },
    { host: "telegram.me", category: "CHAT", pathPrefixes: [] },
    { host: "telegram.dog", category: "CHAT", pathPrefixes: [] },
    // Viber
    { host: "invite.viber.com", category: "CHAT", pathPrefixes: [] },
    { host: "chats.viber.com", category: "CHAT", pathPrefixes: [] },
    { host: "vb.me", category: "CHAT", pathPrefixes: [] },
    // Discord - server invites only
    { host: "discord.gg", category: "CHAT", pathPrefixes: [] },
    { host: "discord.com", category: "CHAT", pathPrefixes: ["/invite/"] },
    { host: "discordapp.com", category: "CHAT", pathPrefixes: ["/invite/"] },
    // Messenger
    { host: "m.me", category: "CHAT", pathPrefixes: [] },
    // Signal
    { host: "signal.group", category: "CHAT", pathPrefixes: [] },
    { host: "signal.me", category: "CHAT", pathPrefixes: [] },
    // Facebook - groups and events only, not profiles or pages. /share/g/ is a group copied from the Facebook app
    { host: "facebook.com", category: "CHAT", pathPrefixes: ["/groups/"] },
    { host: "facebook.com", category: "CHAT", pathPrefixes: ["/share/g/"] },
    { host: "facebook.com", category: "TICKETING", pathPrefixes: ["/events/"] },
    // Luma
    { host: "lu.ma", category: "TICKETING", pathPrefixes: [] },
    { host: "luma.com", category: "TICKETING", pathPrefixes: [] },
    // Eventbrite
    { host: "eventbrite.com", category: "TICKETING", pathPrefixes: [] },
    { host: "eventbrite.co.uk", category: "TICKETING", pathPrefixes: [] },
    { host: "eventbrite.ca", category: "TICKETING", pathPrefixes: [] },
    { host: "eventbrite.com.au", category: "TICKETING", pathPrefixes: [] },
    { host: "eventbrite.ie", category: "TICKETING", pathPrefixes: [] },
    { host: "eventbrite.de", category: "TICKETING", pathPrefixes: [] },
    { host: "eventbrite.fr", category: "TICKETING", pathPrefixes: [] },
    { host: "eventbrite.es", category: "TICKETING", pathPrefixes: [] },
    { host: "eventbrite.it", category: "TICKETING", pathPrefixes: [] },
    { host: "eventbrite.nl", category: "TICKETING", pathPrefixes: [] },
    { host: "eventbrite.be", category: "TICKETING", pathPrefixes: [] },
    { host: "eventbrite.at", category: "TICKETING", pathPrefixes: [] },
    { host: "eventbrite.ch", category: "TICKETING", pathPrefixes: [] },
    { host: "eventbrite.pt", category: "TICKETING", pathPrefixes: [] },
    { host: "eventbrite.se", category: "TICKETING", pathPrefixes: [] },
    { host: "eventbrite.co.nz", category: "TICKETING", pathPrefixes: [] },
    { host: "eventbrite.com.br", category: "TICKETING", pathPrefixes: [] },
    { host: "eventbrite.com.mx", category: "TICKETING", pathPrefixes: [] },
    { host: "eventbrite.sg", category: "TICKETING", pathPrefixes: [] },
    { host: "eventbrite.hk", category: "TICKETING", pathPrefixes: [] },
    { host: "evbt.me", category: "TICKETING", pathPrefixes: [] },
    // Shorteners and link hubs - commonly used to hide a chat invite. Not goo.gl: its subdomain
    // maps.app.goo.gl is Google Maps' share link, and new goo.gl short links can't be made
    { host: "bit.ly", category: "HIDDEN", pathPrefixes: [] },
    { host: "tinyurl.com", category: "HIDDEN", pathPrefixes: [] },
    { host: "t.co", category: "HIDDEN", pathPrefixes: [] },
    { host: "cutt.ly", category: "HIDDEN", pathPrefixes: [] },
    { host: "rb.gy", category: "HIDDEN", pathPrefixes: [] },
    { host: "is.gd", category: "HIDDEN", pathPrefixes: [] },
    { host: "shorturl.at", category: "HIDDEN", pathPrefixes: [] },
    { host: "linktr.ee", category: "HIDDEN", pathPrefixes: [] },
    { host: "lnk.bio", category: "HIDDEN", pathPrefixes: [] },
    { host: "beacons.ai", category: "HIDDEN", pathPrefixes: [] },
    // Redirect shims that wrap any destination
    { host: "l.instagram.com", category: "HIDDEN", pathPrefixes: [] },
    { host: "l.facebook.com", category: "HIDDEN", pathPrefixes: [] },
    { host: "lm.facebook.com", category: "HIDDEN", pathPrefixes: [] },
  ],
  // App URL schemes that open an outside chat directly (tg://join?invite=…). Treated as CHAT.
  schemes: ["whatsapp", "tg", "viber"],
};

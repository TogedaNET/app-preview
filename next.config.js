/**
 * Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation. This is especially useful
 * for Docker builds.
 */
import "./src/env.js";

/**
 * The backend's ids (UUIDs) in the characters they use. Next puts a captured value into the new
 * address as it is, so anything else (a slash, %, a non-ASCII letter) must not match: it falls
 * through to the 404 instead of a broken rewrite. The legacy redirects check the same characters
 * (`legacyRedirect` in src/lib/links/urls.ts, run by the middleware).
 */
const ID = "[A-Za-z0-9_-]{1,100}";

/**
 * The `id` query value, for a destination's `:id`.
 * @type {{ type: "query"; key: string; value: string }[]}
 */
const idQuery = [{ type: "query", key: "id", value: `(?<id>${ID})` }];

/** @type {import("next").NextConfig} */
const config = {
  async rewrites() {
    return [
      {
        source: "/.well-known/apple-app-site-association",
        destination: "https://api.togeda.net/.well-known/apple-app-site-association",
      },
      // Share and tier links (the app's universal links, AASA claims /in-app/*) render the page
      // in place: the address stays the link, so copying it still opens the app for the next person.
      { source: "/in-app/event", has: idQuery, destination: "/event/:id" },
      { source: "/in-app/club", has: idQuery, destination: "/club/:id" },
      // A profile, from ticket 1.9. iOS shares profiles on api.togeda.net, which the backend
      // answers with an install page; the web shares its own host instead. The app still opens
      // these, because its URL handler matches on the path after /in-app/ rather than the host
      // (`App/ViewModel/URLHandler.swift:39-59`) and its entitlements claim both hosts.
      { source: "/in-app/user", has: idQuery, destination: "/user/:id" },
      { source: `/in-app/club/:clubId(${ID})/tiers/:tierId(${ID})/subscribe`, destination: "/club/:clubId?tiers=1" },
      {
        source: `/in-app/club/:clubId(${ID})/tiers/:tierId(${ID})/accept-price-change`,
        destination: "/club/:clubId?priceChange=:tierId",
      },
    ];
  },
  // The fixed security headers, on every response (ARCHITECTURE §7). The CSP needs a nonce per
  // request, so the middleware sets it. No CORS headers: /api is same-origin only.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: 'geolocation=(self), camera=(), microphone=(), payment=(self "https://js.stripe.com")',
          },
          // Same-origin, but popups this page opens (Google sign-in) can still answer it.
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
        ],
      },
    ];
  },
};

export default config;

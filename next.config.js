/**
 * Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation. This is especially useful
 * for Docker builds.
 */
import "./src/env.js";

/** @type {import("next").NextConfig} */
const config = {
  async rewrites() {
    return [
      {
        source: "/.well-known/apple-app-site-association",
        destination: "https://api.togeda.net/.well-known/apple-app-site-association",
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

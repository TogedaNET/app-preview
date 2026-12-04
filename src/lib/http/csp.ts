import "server-only";

// Every third-party origin the pages load, with what loads it. A new one goes here in the same
// change that needs it (CLAUDE.md § CSP).

/** Stripe.js: the Payment and Express Checkout Elements and 3-D Secure (Stripe's CSP guide). */
const STRIPE_JS = ["https://js.stripe.com", "https://*.js.stripe.com"];
/** Stripe Link, which those Elements show when the Stripe account has it on (Stripe's CSP guide). */
const STRIPE_LINK = ["https://link.com", "https://*.link.com"];
/** The Geist CSS for Stripe's card form (`fonts.cssSrc` in `StripeCheckout`): Stripe.js fetches it from this page. */
const STRIPE_FONT_CSS = "https://fonts.googleapis.com";
/** Google sign-in: Google Identity Services, loaded by `@react-oauth/google` (Google's GIS guide). */
const GOOGLE_SIGN_IN = "https://accounts.google.com/gsi/";
/** The Places city search in the sign-in modal (`useCityAutocomplete`). */
const GOOGLE_MAPS_JS = "https://maps.googleapis.com";
/** The map on event and club pages (`LocationMap`). */
const GOOGLE_MAPS_EMBED = "https://www.google.com/maps/embed/";
/** The register screen's reverse lookup of the browser's position; ticket 1.4 removes it. */
const NOMINATIM = "https://nominatim.openstreetmap.org";
/** Every user, event and club photo: the S3 buckets iOS uploads to. */
const PHOTO_BUCKETS = ["togeda-profile-photos", "togeda-post-photos", "togeda-club-photos"].map(
  (bucket) => `https://${bucket}.s3.eu-central-1.amazonaws.com`,
);

/** A fresh nonce for one response: 128 random bits, base64. */
export function newNonce(): string {
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
}

/**
 * The Content-Security-Policy for one response (ARCHITECTURE §7). Scripts run only with the nonce,
 * and `'strict-dynamic'` trusts the scripts they add (Stripe, Google sign-in, Maps), so no loader
 * needs the nonce. Browsers that support `'strict-dynamic'` ignore the host names after it; they
 * are there for older ones. `dev` adds `'unsafe-eval'`, which React needs in development only.
 */
export function contentSecurityPolicy(nonce: string, { dev = false }: { dev?: boolean } = {}): string {
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": [
      "'self'",
      `'nonce-${nonce}'`,
      "'strict-dynamic'",
      ...STRIPE_JS,
      `${GOOGLE_SIGN_IN}client`,
      GOOGLE_MAPS_JS,
      ...(dev ? ["'unsafe-eval'"] : []),
    ],
    // A nonce can't cover style="…" attributes, which many components render (decided 2026-12-03).
    "style-src": ["'self'", "'unsafe-inline'", `${GOOGLE_SIGN_IN}style`],
    "img-src": ["'self'", "data:", "blob:", ...PHOTO_BUCKETS, "https://*.link.com"],
    "font-src": ["'self'"],
    "connect-src": [
      "'self'",
      "https://api.stripe.com",
      ...STRIPE_LINK,
      STRIPE_FONT_CSS,
      GOOGLE_SIGN_IN,
      GOOGLE_MAPS_JS,
      NOMINATIM,
    ],
    "frame-src": [...STRIPE_JS, "https://hooks.stripe.com", ...STRIPE_LINK, GOOGLE_SIGN_IN, GOOGLE_MAPS_EMBED],
    "frame-ancestors": ["'none'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
  };
  return Object.entries(directives)
    .map(([name, sources]) => `${name} ${sources.join(" ")}`)
    .join("; ");
}

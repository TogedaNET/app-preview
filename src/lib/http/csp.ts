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
/** The map on event and club pages (`LocationMap`), an iframe. */
const GOOGLE_MAPS_EMBED = "https://www.google.com/maps/embed/";
/**
 * The Maps JavaScript API, which draws the Map tab (ticket 2.7): the loader script and the tile,
 * style and marker-library requests it makes. The hosts come from Google's Maps CSP guide.
 *
 * There is still no geocoding host here, and no nominatim (ticket 1.4): city and place lookups go
 * through /api/places/*, so the browser asks our own origin for them and Google's key stays on the
 * server. This list is only what it takes to *draw* a map.
 *
 * `'unsafe-eval'`, which Google's guide also lists, is deliberately left out: our policy forbids it
 * outside development. The map is QA'd without it.
 */
const GOOGLE_MAPS_JS = "https://maps.googleapis.com";
/** The map's own sprites, tiles and labels (Google's Maps CSP guide). */
const GOOGLE_MAPS_IMAGES = ["https://maps.gstatic.com", "https://*.googleapis.com", "https://*.gstatic.com"];
/** The font files the map's labels are set in. */
const GOOGLE_FONT_FILES = "https://fonts.gstatic.com";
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
 * and `'strict-dynamic'` trusts the scripts they add (Stripe, Google sign-in), so no loader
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
    // `STRIPE_FONT_CSS` is fonts.googleapis.com: Stripe's Elements load their stylesheet from it,
    // and so does the Maps JS (ticket 2.7). The name is Stripe's only because Stripe needed it first.
    "style-src": ["'self'", "'unsafe-inline'", `${GOOGLE_SIGN_IN}style`, STRIPE_FONT_CSS],
    "img-src": ["'self'", "data:", "blob:", ...PHOTO_BUCKETS, "https://*.link.com", ...GOOGLE_MAPS_IMAGES],
    "font-src": ["'self'", GOOGLE_FONT_FILES],
    "connect-src": [
      "'self'",
      "https://api.stripe.com",
      ...STRIPE_LINK,
      STRIPE_FONT_CSS,
      GOOGLE_SIGN_IN,
      GOOGLE_MAPS_JS,
    ],
    // The Maps library renders its tiles in workers it creates from blobs. Without this the
    // directive falls back to default-src 'self' and the map draws nothing.
    "worker-src": ["'self'", "blob:"],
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

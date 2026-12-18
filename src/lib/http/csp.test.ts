import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, newNonce } from "./csp";

/** The policy as `{ directive: sources }`. */
function parse(policy: string): Record<string, string[]> {
  return Object.fromEntries(
    policy.split("; ").map((directive) => {
      const [name = "", ...sources] = directive.split(" ");
      return [name, sources];
    }),
  );
}

describe("contentSecurityPolicy", () => {
  const policy = parse(contentSecurityPolicy("abc123=="));

  it("runs scripts only with the nonce, and trusts what they load", () => {
    expect(policy["script-src"]).toContain("'nonce-abc123=='");
    expect(policy["script-src"]).toContain("'strict-dynamic'");
  });

  it("never allows inline scripts or eval in production", () => {
    expect(policy["script-src"]).not.toContain("'unsafe-inline'");
    expect(policy["script-src"]).not.toContain("'unsafe-eval'");
  });

  it("allows eval in development only, for React", () => {
    expect(parse(contentSecurityPolicy("abc123==", { dev: true }))["script-src"]).toContain("'unsafe-eval'");
  });

  it("blocks framing, plugins, <base> and foreign form targets", () => {
    expect(policy["frame-ancestors"]).toEqual(["'none'"]);
    expect(policy["object-src"]).toEqual(["'none'"]);
    expect(policy["base-uri"]).toEqual(["'self'"]);
    expect(policy["form-action"]).toEqual(["'self'"]);
  });

  it("names every host: no wildcard and no whole scheme", () => {
    for (const sources of Object.values(policy)) {
      for (const source of sources) {
        expect(["*", "https:", "http:", "wss:"]).not.toContain(source);
      }
    }
  });

  it("lets the browser draw a map, and nothing more", () => {
    // Ticket 2.7 added the Maps JS hosts back for the Map tab. Only the hosts that *draw* a map:
    // city and place lookups still go through /api/places/*, so Google's key stays on the server
    // (ticket 1.4) and no geocoding host is reachable from the browser.
    expect(policy["script-src"]).toContain("https://maps.googleapis.com");
    expect(policy["connect-src"]).toContain("https://maps.googleapis.com");
    expect(policy["img-src"]).toContain("https://maps.gstatic.com");
    expect(policy["font-src"]).toContain("https://fonts.gstatic.com");
    // The library renders tiles in workers it creates from blobs.
    expect(policy["worker-src"]).toContain("blob:");
    // The iframe map on event and club pages is still frame-src only.
    expect(policy["frame-src"]).toContain("https://www.google.com/maps/embed/");
  });

  it("reaches no geocoding service from the browser", () => {
    for (const sources of Object.values(policy)) {
      expect(sources).not.toContain("https://nominatim.openstreetmap.org");
      expect(sources).not.toContain("https://places.googleapis.com");
      expect(sources).not.toContain("https://geocode.googleapis.com");
    }
  });

  it("allows photos only from the three S3 buckets", () => {
    const s3 = (policy["img-src"] ?? []).filter((source) => source.includes("amazonaws.com"));
    expect(s3).toEqual([
      "https://togeda-profile-photos.s3.eu-central-1.amazonaws.com",
      "https://togeda-post-photos.s3.eu-central-1.amazonaws.com",
      "https://togeda-club-photos.s3.eu-central-1.amazonaws.com",
    ]);
  });
});

describe("newNonce", () => {
  it("is 128 random bits in base64, new every time", () => {
    const a = newNonce();
    expect(a).toMatch(/^[A-Za-z0-9+/]{22}==$/);
    expect(newNonce()).not.toBe(a);
  });
});

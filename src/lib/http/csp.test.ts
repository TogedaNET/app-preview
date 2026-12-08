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

  it("lets the browser reach no map or geocoding service", () => {
    // Ticket 1.4: city and place lookups go through /api/places/*, so no Google Maps JS and no
    // nominatim. The map iframe on event and club pages is frame-src only.
    for (const [directive, sources] of Object.entries(policy)) {
      if (directive === "frame-src") continue;
      expect(sources).not.toContain("https://maps.googleapis.com");
      expect(sources).not.toContain("https://nominatim.openstreetmap.org");
    }
    expect(policy["frame-src"]).toContain("https://www.google.com/maps/embed/");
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

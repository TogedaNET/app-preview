import { describe, expect, it } from "vitest";
import { isAllowedApiRequest } from "./csrf";

const h = (headers: Record<string, string>) => new Headers(headers);

describe("isAllowedApiRequest", () => {
  it("lets reads through whatever their origin", () => {
    for (const method of ["GET", "HEAD", "OPTIONS", "get"]) {
      expect(isAllowedApiRequest(method, h({ origin: "https://evil.example", host: "app.togeda.net" }))).toBe(true);
    }
  });

  it("allows a write from this site", () => {
    expect(isAllowedApiRequest("POST", h({ origin: "https://app.togeda.net", host: "app.togeda.net" }))).toBe(true);
    expect(isAllowedApiRequest("DELETE", h({ origin: "http://localhost:3001", host: "localhost:3001" }))).toBe(true);
  });

  it("compares with the host the proxy forwarded", () => {
    const headers = h({
      origin: "https://app.togeda.net",
      host: "10.0.0.7:8080",
      "x-forwarded-host": "app.togeda.net",
    });
    expect(isAllowedApiRequest("POST", headers)).toBe(true);
    expect(
      isAllowedApiRequest("POST", h({ origin: "https://10.0.0.7:8080", host: "10.0.0.7:8080", "x-forwarded-host": "app.togeda.net" })),
    ).toBe(false);
  });

  it("refuses a write from another site", () => {
    expect(isAllowedApiRequest("POST", h({ origin: "https://evil.example", host: "app.togeda.net" }))).toBe(false);
    expect(isAllowedApiRequest("PUT", h({ origin: "https://app.togeda.net.evil.example", host: "app.togeda.net" }))).toBe(false);
  });

  it("refuses a sibling subdomain (same-site, so Lax cookies would go)", () => {
    expect(isAllowedApiRequest("POST", h({ origin: "https://www.togeda.net", host: "app.togeda.net" }))).toBe(false);
  });

  it("refuses another port on the same host", () => {
    expect(isAllowedApiRequest("POST", h({ origin: "http://localhost:3002", host: "localhost:3001" }))).toBe(false);
  });

  it('refuses Origin "null" (sandboxed frames, some redirects)', () => {
    expect(isAllowedApiRequest("POST", h({ origin: "null", host: "app.togeda.net" }))).toBe(false);
  });

  it("refuses a write with neither Origin nor Sec-Fetch-Site", () => {
    expect(isAllowedApiRequest("POST", h({ host: "app.togeda.net" }))).toBe(false);
  });

  it("accepts Sec-Fetch-Site: same-origin when there is no Origin", () => {
    expect(isAllowedApiRequest("POST", h({ "sec-fetch-site": "same-origin", host: "app.togeda.net" }))).toBe(true);
    expect(isAllowedApiRequest("POST", h({ "sec-fetch-site": "same-site", host: "app.togeda.net" }))).toBe(false);
    expect(isAllowedApiRequest("POST", h({ "sec-fetch-site": "cross-site", host: "app.togeda.net" }))).toBe(false);
  });

  it("refuses a write with no host to compare with", () => {
    expect(isAllowedApiRequest("POST", h({ origin: "https://app.togeda.net" }))).toBe(false);
  });
});

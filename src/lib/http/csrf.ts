import "server-only";

const READS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Whether a request to /api may go on (the CSRF check, run by the middleware). Reads always may:
 * GET never changes anything. A write must come from this site:
 * - an `Origin` whose host is the host the request was sent to (`x-forwarded-host` behind a
 *   proxy, else `Host`), the check Next runs for server actions;
 * - or, without `Origin`, `Sec-Fetch-Site: same-origin`.
 * `Origin: null`, another host (a sibling subdomain included) or neither header is refused.
 * The request host comes from the headers because `req.nextUrl.host` is the server's own bind
 * address, not the host the browser asked for.
 */
export function isAllowedApiRequest(method: string, headers: Headers): boolean {
  if (READS.has(method.toUpperCase())) return true;

  const origin = headers.get("origin");
  if (origin) {
    let originHost: string;
    try {
      originHost = new URL(origin).host;
    } catch {
      return false; // "null" and anything that isn't a URL
    }
    const requestHost = headers.get("x-forwarded-host")?.split(",")[0]?.trim() ?? headers.get("host");
    return !!requestHost && originHost.toLowerCase() === requestHost.toLowerCase();
  }

  return headers.get("sec-fetch-site") === "same-origin";
}

// The four social handles on a profile, as links. Ported from iOS
// `Helpers/ExternalAppsDeepLinks.swift:104-185`: iOS tries the app's own scheme first and falls
// back to the web address, so the web uses that same web address.
//
// Every handle is a value the person typed, so it is encoded into the path, and LinkedIn's — which
// is a whole URL, not a handle — is accepted only when it is http(s). A `javascript:` value in an
// href would run as script, which is why this returns null rather than passing it through.

const handleUrl = (base: string, handle: string): string | null => {
  const trimmed = handle.trim();
  return trimmed === "" ? null : `${base}${encodeURIComponent(trimmed)}`;
};

/** iOS `https://www.instagram.com/<username>/`. */
export const instagramUrl = (handle: string): string | null => {
  const url = handleUrl("https://www.instagram.com/", handle);
  return url === null ? null : `${url}/`;
};

/** iOS `https://www.tiktok.com/@<username>`. */
export const tiktokUrl = (handle: string): string | null => handleUrl("https://www.tiktok.com/@", handle);

/** iOS `https://x.com/<username>`. */
export const xUrl = (handle: string): string | null => handleUrl("https://x.com/", handle);

/** LinkedIn is stored as a whole URL and opened as it is (iOS `openLinkedInProfile`). */
export function linkedinUrl(value: string): string | null {
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/**
 * A person's name out of their LinkedIn URL: the segment after `/in/`, split on `-`, its first two
 * parts capitalised (iOS `linkedInURLToName`). Null when there is no `/in/` segment or it holds
 * fewer than two parts — the chip then reads iOS's literal "Linkedin".
 */
export function linkedinUrlToName(value: string): string | null {
  let segments: string[];
  try {
    segments = new URL(value.trim()).pathname.split("/").filter((part) => part !== "");
  } catch {
    return null;
  }

  const index = segments.indexOf("in");
  const username = index === -1 ? undefined : segments[index + 1];
  if (username === undefined) return null;

  const parts = username.split("-").filter((part) => part !== "");
  const [first, last] = parts;
  if (first === undefined || last === undefined) return null;

  return `${capitalised(first)} ${capitalised(last)}`;
}

/** Swift's `.capitalized` on one word: first letter up, the rest down. */
const capitalised = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();

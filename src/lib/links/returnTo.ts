// Where to send someone after they sign in. Safe for client components.

const MAX_LENGTH = 512;
const BASE = "https://return-to.invalid";

/**
 * `value` when it is a path on this site, else `fallback`. Only a relative path that starts with
 * one `/` passes: no `//host`, no `/\host`, no scheme, no backslash or control character (also
 * once decoded), and at most 512 characters. Never redirect to a full URL taken from a request.
 */
export function safeReturnTo(value: string | null | undefined, fallback = "/"): string {
  if (!value || value.length > MAX_LENGTH) return fallback;

  let decoded: string;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    return fallback;
  }

  for (const v of [value, decoded]) {
    if (!v.startsWith("/") || v.startsWith("//")) return fallback;
    if (/[\u0000-\u001f\u007f\\]/.test(v)) return fallback;
  }

  // Anything that would leave this origin once resolved isn't a path on this site.
  try {
    if (new URL(value, BASE).origin !== BASE) return fallback;
  } catch {
    return fallback;
  }
  return value;
}

/** The sign-in page, coming back to `returnTo` afterwards. */
export function loginPath(returnTo: string): string {
  return `/login?returnTo=${encodeURIComponent(safeReturnTo(returnTo))}`;
}

/** Onboarding, coming back to `returnTo` once the profile is created (ticket 1.5). */
export function onboardingPath(returnTo: string): string {
  const safe = safeReturnTo(returnTo);
  return safe === "/" ? "/onboarding" : `/onboarding?returnTo=${encodeURIComponent(safe)}`;
}

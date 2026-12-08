import "server-only";
import { z } from "zod";
import { env } from "~/env.js";

/**
 * The block case, in one httpOnly cookie (ticket 1.6). iOS keeps the same thing in the keychain
 * (`Managers/BlockCaseStore.swift`), where it survives sign-out and reinstall; a cookie is the
 * browser's only store that survives sign-out, is unreadable to scripts, and reaches the server,
 * which is the only side that writes it.
 *
 * It holds two things:
 * - the **case**: `caseId`, written by `routeError` the moment the backend refuses this person with a
 *   block, and the one thing `/blocked` cannot work without;
 * - the **identity**: `userId`, `fullName` and `email`, captured while the session still worked, and
 *   sent on an appeal as the backend's `claimed*` fields. It has to be captured early: once the
 *   account is banned every authenticated endpoint refuses it, so nothing can tell us who they were
 *   afterwards, and `BlockCaseStatusDto` carries no name or email of its own. iOS captures it on
 *   every `currentUser` load (`Managers/UserViewModel.swift:18`); we do it on every `/api/users/me`.
 *
 * `sessionCookies.clear()` doesn't touch this one — that is the point of it being separate.
 */

/** A backend id, the same bound as `lib/validation/params.ts`. */
const id = z.string().min(1).max(100);

const blockCaseSchema = z.object({
  caseId: id.optional(),
  userId: id.optional(),
  fullName: z.string().min(1).max(200).optional(),
  email: z.string().min(1).max(320).optional(),
});

export type BlockCase = z.infer<typeof blockCaseSchema>;

/** 180 days, refreshed on every write. A case older than that is rewritten by the next refused call. */
const MAX_AGE = 60 * 60 * 24 * 180;

/** In production: Secure, and `__Host-` so no subdomain can set or read it (as the session cookies). */
export const BLOCK_CASE_COOKIE = env.NODE_ENV === "production" ? "__Host-togeda_block" : "togeda_block";

type CookieAttributes = {
  httpOnly: true;
  secure: boolean;
  sameSite: "lax";
  path: string;
  maxAge: number;
};

/** The parts of `NextRequest.cookies` and `NextResponse.cookies` this module needs. */
export interface CookieReader {
  get(name: string): { value: string } | undefined;
}
export interface CookieWriter {
  set(name: string, value: string, attributes: CookieAttributes): unknown;
}

const attributes = (maxAge: number): CookieAttributes => ({
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  maxAge,
});

/**
 * base64url, so the JSON's `{`, `"` and `,` never meet a cookie serialiser. Not obfuscation: the
 * cookie is httpOnly and holds nothing the person doesn't already know about themselves.
 */
export function encodeBlockCase(value: BlockCase): string {
  return Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
}

/** The stored case, or null when there is none, it isn't readable, or it holds nothing we'd keep. */
export function decodeBlockCase(raw: string | undefined): BlockCase | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  const result = blockCaseSchema.safeParse(parsed);
  if (!result.success) return null;
  return Object.keys(result.data).length > 0 ? result.data : null;
}

/**
 * `patch` over `current`, keeping every field `patch` doesn't carry. Only non-empty values are
 * written, so a later, thinner refusal never blanks identity captured earlier
 * (iOS `BlockCaseStore.write`, which guards the same way).
 */
export function mergeBlockCase(current: BlockCase | null, patch: BlockCase): BlockCase {
  const merged: BlockCase = { ...current };
  for (const [key, value] of Object.entries(patch) as [keyof BlockCase, string | undefined][]) {
    if (value !== undefined && value.trim() !== "") merged[key] = value;
  }
  return merged;
}

/** Whether `patch`'s values are all already stored, so there is nothing to write. */
export function identityUnchanged(current: BlockCase | null, patch: BlockCase): boolean {
  const merged = mergeBlockCase(current, patch);
  const keys = new Set([...Object.keys(merged), ...Object.keys(current ?? {})]) as Set<keyof BlockCase>;
  for (const key of keys) if (merged[key] !== current?.[key]) return false;
  return true;
}

export function readBlockCase(cookies: CookieReader): BlockCase | null {
  return decodeBlockCase(cookies.get(BLOCK_CASE_COOKIE)?.value);
}

export function writeBlockCase(cookies: CookieWriter, value: BlockCase): void {
  cookies.set(BLOCK_CASE_COOKIE, encodeBlockCase(value), attributes(MAX_AGE));
}

/** Deleted with the attributes it was set with, as the session cookies are. */
export function clearBlockCase(cookies: CookieWriter): void {
  cookies.set(BLOCK_CASE_COOKIE, "", attributes(0));
}

/**
 * The backend refused this person with a block: keep the case beside whatever identity is stored.
 * `userId` comes from the verified session, never from a request body (CLAUDE.md § Security).
 */
export function recordBlockCase(
  from: CookieReader,
  to: CookieWriter,
  patch: { caseId: string; userId?: string },
): void {
  writeBlockCase(to, mergeBlockCase(readBlockCase(from), patch));
}

/**
 * The signed-in person, from the backend's own answer. Written only when it adds something, so a
 * `/api/users/me` read on every page doesn't send a `Set-Cookie` every time.
 */
export function recordIdentity(
  from: CookieReader,
  to: CookieWriter,
  identity: { userId?: string; fullName?: string; email?: string },
): void {
  const current = readBlockCase(from);
  if (identityUnchanged(current, identity)) return;
  writeBlockCase(to, mergeBlockCase(current, identity));
}

/**
 * A sign-in succeeded. iOS clears the stored case here (`AuthService.swift:251, 292, 429, 479`),
 * because on iOS reaching the backend's auth endpoint at all proves the block doesn't apply. The web
 * signs in at Cognito, which knows nothing of Togeda bans, so a sign-in is *not* that proof — but it
 * is proof of who is at the keyboard. Replacing the cookie with just their email is what stops a
 * second person on a shared browser inheriting the first person's blocked page. If they are banned
 * too, their first backend call writes a fresh case.
 */
export function recordSignIn(to: CookieWriter, email: string | undefined): void {
  const trimmed = email?.trim();
  if (trimmed) writeBlockCase(to, { email: trimmed });
  else clearBlockCase(to);
}

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import type { ZodSchema } from "zod";
import { env } from "~/env.js";

/**
 * Parse and validate a JSON request body against a Zod schema.
 * Returns the validated data or a 400 NextResponse error.
 */
export async function parseBody<T>(
  req: NextRequest,
  schema: ZodSchema<T>,
): Promise<{ data: T; error?: never } | { error: NextResponse; data?: never }> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return { error: NextResponse.json({ error: "Invalid JSON" }, { status: 400 }) };
  }

  const result = schema.safeParse(raw);
  if (!result.success) {
    const message = result.error.issues.map((i) => i.message).join(", ");
    return { error: NextResponse.json({ error: message }, { status: 400 }) };
  }

  return { data: result.data };
}

/**
 * Parse and validate URL search params against a Zod schema.
 * Extracts keys defined in the schema from searchParams.
 */
export function parseParams<T>(
  searchParams: URLSearchParams,
  schema: ZodSchema<T>,
): { data: T; error?: never } | { error: NextResponse; data?: never } {
  const raw: Record<string, string> = {};
  for (const [key, value] of searchParams.entries()) {
    raw[key] = value;
  }

  const result = schema.safeParse(raw);
  if (!result.success) {
    const message = result.error.issues.map((i) => i.message).join(", ");
    return { error: NextResponse.json({ error: message }, { status: 400 }) };
  }

  return { data: result.data };
}

/**
 * Create a sanitized error response from a failed backend call.
 * In development, includes the original error for debugging.
 */
export function backendError(
  fallbackMessage: string,
  status: number,
  rawError?: string,
): NextResponse {
  const error =
    env.NODE_ENV === "development" && rawError
      ? `${fallbackMessage}: ${rawError}`
      : fallbackMessage;
  return NextResponse.json({ error }, { status: status >= 500 ? 502 : status });
}

/**
 * Call the backend and relay its answer. Success bodies pass through as-is. Failures become
 * `{ error, errorCode? }` with the backend's status: the backend's own `message` is kept because
 * checkout errors (bad promo code, sold out, over capacity) are meant for the buyer, and
 * `errorCode` lets the client recognise e.g. CLUB_MEMBERSHIP_REQUIRED / TIER_SUBSCRIPTION_REQUIRED.
 */
export async function forwardToBackend(
  url: string | URL,
  init: RequestInit,
  fallbackMessage: string,
): Promise<NextResponse> {
  try {
    const res = await fetch(url, { ...init, cache: "no-store" });
    const text = await res.text().catch(() => "");
    let body: unknown = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      // non-JSON body
    }

    if (!res.ok) {
      const parsed = (body ?? {}) as { message?: string; error?: string; errorCode?: string };
      const error =
        res.status >= 500 ? fallbackMessage : (parsed.message ?? parsed.error ?? fallbackMessage);
      return NextResponse.json(
        { error, ...(parsed.errorCode ? { errorCode: parsed.errorCode } : {}) },
        { status: res.status >= 500 ? 502 : res.status },
      );
    }

    return NextResponse.json(body ?? { success: true });
  } catch {
    return NextResponse.json({ error: fallbackMessage }, { status: 502 });
  }
}

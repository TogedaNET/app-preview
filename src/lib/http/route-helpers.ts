import "server-only";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import type { ZodSchema } from "zod";
import { env } from "~/env.js";
import { TogedaApiError } from "~/lib/api/errors";
import type { ErrorResponse } from "~/lib/app-api/types/common";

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
 * The response for a failed backend call in a route handler.
 * - TogedaApiError: the backend's status (5xx becomes 502) with `{ error, code }`. `error` is the
 *   backend's message, or `fallback` when `forwardMessage` is false or there is none.
 *   In development, `debugMessage` adds what the backend said.
 * - Anything else (network failure, timeout): `{ error: fallback }` with 500.
 */
export function routeError(
  err: unknown,
  fallback: string,
  { forwardMessage = true }: { forwardMessage?: boolean } = {},
): NextResponse<ErrorResponse> {
  if (!(err instanceof TogedaApiError)) {
    return NextResponse.json<ErrorResponse>({ error: fallback }, { status: 500 });
  }
  const body: ErrorResponse = {
    error: forwardMessage ? (err.backendMessage ?? fallback) : fallback,
    code: err.errorCode,
  };
  if (env.NODE_ENV === "development") {
    body.debugMessage = `${err.message}: ${err.debugMessage ?? err.backendMessage ?? "no message"}`;
  }
  return NextResponse.json<ErrorResponse>(body, { status: err.status >= 500 ? 502 : err.status });
}

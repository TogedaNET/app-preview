import "server-only";
import type { Schemas } from "./types";

/** Every error body the spec declares for the operations we call. */
export type BackendErrorBody =
  | Schemas["ApiError"]
  | Schemas["RateLimitError"]
  | Schemas["AuthBlockedError"];

/** A backend call that got a non-2xx answer. Network failures and timeouts are not wrapped. */
export class TogedaApiError extends Error {
  override readonly name = "TogedaApiError";
  readonly operationId: string;
  readonly status: number;
  /** The parsed error body, or undefined when the backend sent none or it wasn't JSON. */
  readonly body: BackendErrorBody | undefined;

  constructor(
    operationId: string,
    status: number,
    body: BackendErrorBody | undefined,
  ) {
    super(`${operationId} failed with status ${status}`);
    this.operationId = operationId;
    this.status = status;
    this.body = body;
  }

  /** For example BANNED_FROM_CLUB or ACCOUNT_BANNED. Present only on some 403s. */
  get errorCode(): string | undefined {
    return this.body && "errorCode" in this.body
      ? this.body.errorCode
      : undefined;
  }

  /** The block case, present whenever errorCode is. */
  get caseId(): string | undefined {
    return this.body && "caseId" in this.body ? this.body.caseId : undefined;
  }

  /** The backend's human-readable message. */
  get backendMessage(): string | undefined {
    return this.body && "message" in this.body ? this.body.message : undefined;
  }

  get debugMessage(): string | undefined {
    return this.body && "debugMessage" in this.body
      ? this.body.debugMessage
      : undefined;
  }
}

/**
 * The shape openapi-fetch resolves to: data on success, error otherwise.
 * NonNullable because inference also collects `undefined` from the error branch's `data?: never`;
 * this keeps the success type exactly the spec schema, as openapi-fetch itself types it.
 */
type FetchResult<T> =
  | { data: NonNullable<T>; error?: never; response: Response }
  | { data?: never; error: BackendErrorBody; response: Response };

/**
 * Awaits an openapi-fetch call and returns its data, or throws TogedaApiError.
 * Checks `response.ok` as well as `error`: openapi-fetch hands back a non-JSON error body as raw
 * text and an empty one as "", which is falsy. Network failures and timeouts are rethrown unchanged.
 */
export async function unwrap<T>(
  operationId: string,
  call: Promise<FetchResult<T>>,
): Promise<NonNullable<T>> {
  const result = await call;
  if (result.error !== undefined || !result.response.ok) {
    // At runtime `error` can be a string even though the spec types it as an object.
    const body =
      typeof result.error === "object" && result.error !== null
        ? result.error
        : undefined;
    throw new TogedaApiError(operationId, result.response.status, body);
  }
  return result.data;
}

/** 403 codes for someone removed and banned from a club or event. Same set as iOS AppError.banErrorCodes. */
export const BAN_ERROR_CODES: ReadonlySet<string> = new Set([
  "BANNED_FROM_CLUB",
  "BANNED_FROM_EVENT",
]);

export function isNotFound(e: unknown): e is TogedaApiError {
  return e instanceof TogedaApiError && e.status === 404;
}

export function isConflict(e: unknown): e is TogedaApiError {
  return e instanceof TogedaApiError && e.status === 409;
}

/** Banned from that one club or event (a club ban covers its events too). */
export function isBan(e: unknown): e is TogedaApiError {
  return (
    e instanceof TogedaApiError &&
    e.status === 403 &&
    e.errorCode !== undefined &&
    BAN_ERROR_CODES.has(e.errorCode)
  );
}

/** The account or device itself is blocked: the case where iOS signs the person out. */
export function isAccountBlocked(e: unknown): e is TogedaApiError {
  return (
    e instanceof TogedaApiError &&
    e.status === 403 &&
    e.caseId !== undefined &&
    e.errorCode !== undefined &&
    !BAN_ERROR_CODES.has(e.errorCode)
  );
}

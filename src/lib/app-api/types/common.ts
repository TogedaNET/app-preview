// Our own /api routes, shared by every route: the types both sides check against.
// Each route answers with NextResponse.json<T>() and ../core.ts returns the same T.
// Types only: safe for client components.

/**
 * Every error a route sends: a message, the backend's errorCode when there is one, the block case
 * when the account or device is blocked, and dev-only detail.
 */
export type ErrorResponse = {
  error?: string;
  code?: string;
  caseId?: string;
  debugMessage?: string;
};

export type SuccessResponse = { success: true };

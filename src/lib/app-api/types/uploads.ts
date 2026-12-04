// Our own /api routes, uploads: the types both sides check against.
// Each route answers with NextResponse.json<T>() and ../uploads.ts returns the same T.
// Types only: safe for client components.

export type UploadResponse = { url: string };

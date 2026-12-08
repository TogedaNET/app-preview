import { NextResponse } from "next/server";
import { mediaPhotoQuery } from "~/lib/app-api/schemas/media";
import type { ErrorResponse } from "~/lib/app-api/types/common";
import { defineRoute } from "~/lib/http/defineRoute";
import { isAllowedImageType, MAX_PHOTO_BYTES, photoFileName } from "~/lib/media/photos";

// Serves one of our own S3 photos through this origin, for the two things the browser cannot do
// with a cross-origin image: save it as a file, and read its pixels onto a canvas. The buckets have
// no CORS configuration at all (checked 2026-12-07: a preflight answers 403 with no CORS headers),
// and `<a download>` is ignored cross-origin, so both have to come through here.
//
// `auth: "none"` because these are the public event, club and profile photos the pages already show
// to signed-out visitors: the route adds no read access, only the headers S3 does not send.
// The URL allow-list in `isPhotoUrl` is the whole defence — this route fetches what it is given.

/**
 * Reads the body up to `max` bytes and stops there, so a huge or endless answer is dropped as it
 * arrives instead of being buffered whole and measured afterwards.
 */
async function readCapped(
  body: ReadableStream<Uint8Array> | null,
  max: number,
): Promise<Uint8Array<ArrayBuffer> | null> {
  if (body === null) return null;
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, at);
    at += chunk.byteLength;
  }
  return bytes;
}

export const GET = defineRoute({
  rateLimit: { key: "media:photo", perMinute: 30 },
  auth: "none",
  query: mediaPhotoQuery,
  async handler({ query }) {
    // `manual` so the upstream cannot bounce us to a host the allow-list never saw; the timeout so
    // a bucket that stops answering cannot hold a request handler open.
    const upstream = await fetch(query.url, { redirect: "manual", signal: AbortSignal.timeout(10_000) });
    if (!upstream.ok) {
      return NextResponse.json<ErrorResponse>(
        { error: "Couldn't load this photo." },
        { status: upstream.status === 404 ? 404 : 502 },
      );
    }

    const type = upstream.headers.get("content-type") ?? "";
    if (!isAllowedImageType(type)) {
      // Never let this route serve HTML or a script from our own origin.
      return NextResponse.json<ErrorResponse>({ error: "Couldn't load this photo." }, { status: 502 });
    }

    // The header first, when there is one, so an oversized photo costs nothing to refuse.
    const declared = Number(upstream.headers.get("content-length") ?? "0");
    const bytes = declared > MAX_PHOTO_BYTES ? null : await readCapped(upstream.body, MAX_PHOTO_BYTES);
    if (bytes === null) {
      return NextResponse.json<ErrorResponse>({ error: "Couldn't load this photo." }, { status: 502 });
    }

    const headers = new Headers({ "Content-Type": type });
    if (query.download) {
      headers.set("Content-Disposition", `attachment; filename="${photoFileName(query.url)}"`);
    }
    return new NextResponse(bytes, { headers });
  },
  errors: { fallback: "Couldn't load this photo.", forwardMessage: false },
});
